import type { FastifyInstance } from "fastify";
import { Action, Resource, UserRole, markAttendanceSchema } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

async function canTeacherAccessSection(
  userId: string,
  sectionId: string
): Promise<boolean> {
  const staff = await prisma.staffProfile.findUnique({ where: { userId } });
  if (!staff) return false;

  const section = await prisma.section.findFirst({
    where: {
      id: sectionId,
      OR: [
        { classTeacherId: staff.id },
        { teacherAssignments: { some: { teacherId: staff.id } } },
      ],
    },
    select: { id: true },
  });

  return Boolean(section);
}

export async function attendanceRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/mark",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ATTENDANCE, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const parsed = markAttendanceSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const authUser = request.authUser!;
      const { sectionId, date, records } = parsed.data;

      if (authUser.role === UserRole.TEACHER) {
        const allowed = await canTeacherAccessSection(authUser.id, sectionId);
        if (!allowed) {
          return reply
            .code(403)
            .send({ error: "You are not assigned to this section" });
        }
      }

      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.code(400).send({ error: "No active academic session" });
      }

      const targetDate = new Date(`${date}T00:00:00.000Z`);

      await prisma.$transaction(
        records.map((rec) =>
          prisma.attendanceRecord.upsert({
            where: {
              studentEnrollmentId_date: {
                studentEnrollmentId: rec.studentEnrollmentId,
                date: targetDate,
              },
            },
            update: {
              status: rec.status,
              remarks: rec.remarks ?? null,
              markedById: authUser.id,
              markedAt: new Date(),
            },
            create: {
              sessionId: session.id,
              studentEnrollmentId: rec.studentEnrollmentId,
              date: targetDate,
              status: rec.status,
              remarks: rec.remarks ?? null,
              markedById: authUser.id,
            },
          })
        )
      );

      await writeAuditLog({
        actorUserId: authUser.id,
        action: "ATTENDANCE_MARKED",
        entityType: "Section",
        entityId: sectionId,
        newValue: { date, count: records.length },
        request,
      });

      return reply.send({ ok: true, markedCount: records.length, date });
    }
  );

  app.get(
    "/section/:sectionId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ATTENDANCE, Action.READ),
      ],
    },
    async (request, reply) => {
      const { sectionId } = request.params as { sectionId: string };
      const { date } = request.query as { date?: string };
      const authUser = request.authUser!;

      if (authUser.role === UserRole.TEACHER) {
        const allowed = await canTeacherAccessSection(authUser.id, sectionId);
        if (!allowed) {
          return reply.code(403).send({ error: "Forbidden for this section" });
        }
      }

      const dateStr = date ?? new Date().toISOString().slice(0, 10);
      const targetDate = new Date(`${dateStr}T00:00:00.000Z`);

      const enrollments = await prisma.studentEnrollment.findMany({
        where: { sectionId, status: "ACTIVE" },
        include: {
          student: { select: { id: true, admissionNo: true, fullName: true } },
          attendanceRecords: {
            where: { date: targetDate },
            take: 1,
          },
        },
        orderBy: { rollNo: "asc" },
      });

      return reply.send({
        date: dateStr,
        students: enrollments.map((e) => ({
          enrollmentId: e.id,
          rollNo: e.rollNo,
          admissionNo: e.student.admissionNo,
          fullName: e.student.fullName,
          status: e.attendanceRecords[0]?.status ?? null,
          remarks: e.attendanceRecords[0]?.remarks ?? null,
        })),
      });
    }
  );

  app.get(
    "/my",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ATTENDANCE, Action.READ),
      ],
    },
    async (request, reply) => {
      const authUser = request.authUser!;

      if (authUser.role === UserRole.STUDENT) {
        const student = await prisma.student.findUnique({
          where: { userId: authUser.id },
          include: {
            enrollments: {
              where: { session: { isActive: true } },
              include: {
                attendanceRecords: { orderBy: { date: "desc" }, take: 30 },
              },
            },
          },
        });
        return reply.send({ children: student ? [student] : [] });
      }

      if (authUser.role === UserRole.PARENT) {
        const parent = await prisma.parent.findUnique({
          where: { userId: authUser.id },
          include: {
            studentLinks: {
              include: {
                student: {
                  include: {
                    enrollments: {
                      where: { session: { isActive: true } },
                      include: {
                        section: { include: { schoolClass: true } },
                        attendanceRecords: { orderBy: { date: "desc" }, take: 30 },
                      },
                    },
                  },
                },
              },
            },
          },
        });
        return reply.send({
          children: parent?.studentLinks.map((l) => l.student) ?? [],
        });
      }

      return reply.code(400).send({ error: "Use section endpoint for staff" });
    }
  );
}
