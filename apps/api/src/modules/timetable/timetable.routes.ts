import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Action, Resource } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

const upsertSlotSchema = z.object({
  sectionId: z.string().min(1),
  dayOfWeek: z.coerce.number().int().min(1).max(6),
  periodNo: z.coerce.number().int().min(1).max(8),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  subjectId: z.string().min(1),
  teacherId: z.string().min(1),
  roomNo: z.string().max(20).optional(),
});

const assignSubstitutionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timetableSlotId: z.string().min(1),
  substituteTeacherId: z.string().min(1),
  remarks: z.string().max(200).optional(),
});

export async function timetableRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/meta",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.READ),
      ],
    },
    async (_request, reply) => {
      const [subjects, teachers] = await Promise.all([
        prisma.subject.findMany({ orderBy: { name: "asc" } }),
        prisma.staffProfile.findMany({
          where: { staffCategory: "TEACHING" },
          select: { id: true, employeeCode: true, fullName: true, department: true },
          orderBy: { fullName: "asc" },
        }),
      ]);
      return reply.send({ subjects, teachers });
    }
  );

  app.get(
    "/section/:sectionId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.READ),
      ],
    },
    async (request, reply) => {
      const { sectionId } = request.params as { sectionId: string };
      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.send({ slots: [] });
      }

      const slots = await prisma.timetableSlot.findMany({
        where: { sessionId: session.id, sectionId },
        include: {
          subject: { select: { id: true, code: true, name: true } },
          teacher: { select: { id: true, employeeCode: true, fullName: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { periodNo: "asc" }],
      });

      return reply.send({ slots });
    }
  );

  app.post(
    "/slots",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const parsed = upsertSlotSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.code(400).send({ error: "No active academic session" });
      }

      const data = parsed.data;

      // Teacher clash detection across all sections
      const clash = await prisma.timetableSlot.findFirst({
        where: {
          sessionId: session.id,
          teacherId: data.teacherId,
          dayOfWeek: data.dayOfWeek,
          periodNo: data.periodNo,
          NOT: { sectionId: data.sectionId },
        },
        include: {
          section: { include: { schoolClass: true } },
        },
      });

      if (clash) {
        return reply.code(409).send({
          error: `Teacher clash! Already assigned to Class ${clash.section.schoolClass.name}-${clash.section.name} in Period ${data.periodNo}.`,
        });
      }

      const slot = await prisma.timetableSlot.upsert({
        where: {
          sessionId_sectionId_dayOfWeek_periodNo: {
            sessionId: session.id,
            sectionId: data.sectionId,
            dayOfWeek: data.dayOfWeek,
            periodNo: data.periodNo,
          },
        },
        update: {
          startTime: data.startTime,
          endTime: data.endTime,
          subjectId: data.subjectId,
          teacherId: data.teacherId,
          roomNo: data.roomNo ?? null,
        },
        create: {
          sessionId: session.id,
          sectionId: data.sectionId,
          dayOfWeek: data.dayOfWeek,
          periodNo: data.periodNo,
          startTime: data.startTime,
          endTime: data.endTime,
          subjectId: data.subjectId,
          teacherId: data.teacherId,
          roomNo: data.roomNo ?? null,
        },
        include: {
          subject: { select: { id: true, code: true, name: true } },
          teacher: { select: { id: true, employeeCode: true, fullName: true } },
        },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "TIMETABLE_SLOT_SAVED",
        entityType: "TimetableSlot",
        entityId: slot.id,
        newValue: data,
        request,
      });

      return reply.code(201).send({ slot });
    }
  );

  app.get(
    "/substitutions/free-teachers",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.READ),
      ],
    },
    async (request, reply) => {
      const { date, dayOfWeek, periodNo } = request.query as {
        date?: string;
        dayOfWeek?: string;
        periodNo?: string;
      };

      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.send({ freeTeachers: [] });
      }

      const dow = Number(dayOfWeek ?? 1);
      const period = Number(periodNo ?? 1);
      const dateStr = date ?? new Date().toISOString().slice(0, 10);
      const targetDate = new Date(`${dateStr}T00:00:00.000Z`);

      const [allTeachers, busySlots, busySubs] = await Promise.all([
        prisma.staffProfile.findMany({
          where: { staffCategory: "TEACHING" },
          select: { id: true, employeeCode: true, fullName: true, department: true },
          orderBy: { fullName: "asc" },
        }),
        prisma.timetableSlot.findMany({
          where: { sessionId: session.id, dayOfWeek: dow, periodNo: period },
          select: { teacherId: true },
        }),
        prisma.teacherSubstitution.findMany({
          where: {
            date: targetDate,
            timetableSlot: { dayOfWeek: dow, periodNo: period },
          },
          select: { substituteTeacherId: true },
        }),
      ]);

      const busyIds = new Set([
        ...busySlots.map((b) => b.teacherId),
        ...busySubs.map((s) => s.substituteTeacherId),
      ]);

      const freeTeachers = allTeachers.filter((t) => !busyIds.has(t.id));
      return reply.send({ freeTeachers });
    }
  );

  app.get(
    "/substitutions",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.READ),
      ],
    },
    async (request, reply) => {
      const { date } = request.query as { date?: string };
      const dateStr = date ?? new Date().toISOString().slice(0, 10);
      const targetDate = new Date(`${dateStr}T00:00:00.000Z`);

      const substitutions = await prisma.teacherSubstitution.findMany({
        where: { date: targetDate },
        include: {
          timetableSlot: {
            include: {
              section: { include: { schoolClass: true } },
              subject: true,
            },
          },
          absentTeacher: { select: { fullName: true, employeeCode: true } },
          substituteTeacher: { select: { fullName: true, employeeCode: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return reply.send({ date: dateStr, substitutions });
    }
  );

  app.post(
    "/substitutions",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.UPDATE),
      ],
    },
    async (request, reply) => {
      const parsed = assignSubstitutionSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const { date, timetableSlotId, substituteTeacherId, remarks } = parsed.data;
      const slot = await prisma.timetableSlot.findUnique({
        where: { id: timetableSlotId },
      });
      if (!slot) {
        return reply.code(404).send({ error: "Timetable slot not found" });
      }

      const targetDate = new Date(`${date}T00:00:00.000Z`);
      const substitution = await prisma.teacherSubstitution.upsert({
        where: {
          date_timetableSlotId: {
            date: targetDate,
            timetableSlotId,
          },
        },
        update: {
          substituteTeacherId,
          remarks: remarks ?? null,
        },
        create: {
          date: targetDate,
          timetableSlotId,
          absentTeacherId: slot.teacherId,
          substituteTeacherId,
          remarks: remarks ?? null,
        },
        include: {
          absentTeacher: { select: { fullName: true } },
          substituteTeacher: { select: { fullName: true } },
        },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "SUBSTITUTION_ASSIGNED",
        entityType: "TeacherSubstitution",
        entityId: substitution.id,
        newValue: { date, timetableSlotId, substituteTeacherId },
        request,
      });

      return reply.code(201).send({ substitution });
    }
  );

  app.delete(
    "/slots/:slotId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { slotId } = request.params as { slotId: string };
      await prisma.timetableSlot.delete({ where: { id: slotId } });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "TIMETABLE_SLOT_DELETED",
        entityType: "TimetableSlot",
        entityId: slotId,
        request,
      });

      return reply.send({ ok: true });
    }
  );

  app.delete(
    "/substitutions/:subId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.TIMETABLE, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { subId } = request.params as { subId: string };
      await prisma.teacherSubstitution.delete({ where: { id: subId } });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "SUBSTITUTION_CANCELLED",
        entityType: "TeacherSubstitution",
        entityId: subId,
        request,
      });

      return reply.send({ ok: true });
    }
  );
}
