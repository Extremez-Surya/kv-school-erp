import type { FastifyInstance } from "fastify";
import { UserRole as PrismaUserRole, StaffCategory } from "@prisma/client";
import { z } from "zod";
import {
  Action,
  Resource,
  UserRole,
  bulkImportStudentsSchema,
} from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { hashPassword } from "../../lib/crypto.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

export async function academicsRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/sections",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ACADEMICS, Action.READ),
      ],
    },
    async (request, reply) => {
      const authUser = request.authUser!;
      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });

      if (!session) {
        return reply.send({ session: null, sections: [] });
      }

      const isLeadershipOrAdmin = (
        [UserRole.CEO, UserRole.PRINCIPAL, UserRole.VICE_PRINCIPAL, UserRole.ADMIN] as string[]
      ).includes(authUser.role);

      let whereClause: Record<string, unknown> = { sessionId: session.id };

      if (!isLeadershipOrAdmin && authUser.role === UserRole.TEACHER) {
        const staff = await prisma.staffProfile.findUnique({
          where: { userId: authUser.id },
        });
        if (!staff) {
          return reply.send({ session, sections: [] });
        }
        whereClause = {
          sessionId: session.id,
          OR: [
            { classTeacherId: staff.id },
            { teacherAssignments: { some: { teacherId: staff.id } } },
          ],
        };
      }

      const sections = await prisma.section.findMany({
        where: whereClause,
        include: {
          schoolClass: true,
          classTeacher: { select: { id: true, fullName: true, employeeCode: true } },
          _count: { select: { enrollments: { where: { status: "ACTIVE" } } } },
        },
        orderBy: [{ schoolClass: { sortOrder: "asc" } }, { name: "asc" }],
      });

      return reply.send({ session, sections });
    }
  );

  app.get(
    "/sections/:sectionId/students",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STUDENTS, Action.READ),
      ],
    },
    async (request, reply) => {
      const { sectionId } = request.params as { sectionId: string };

      const enrollments = await prisma.studentEnrollment.findMany({
        where: { sectionId, status: "ACTIVE" },
        include: {
          student: {
            include: {
              user: { select: { loginId: true, isActive: true } },
              parentLinks: {
                include: {
                  parent: { select: { fullName: true, phone: true } },
                },
              },
            },
          },
        },
        orderBy: { rollNo: "asc" },
      });

      return reply.send({ students: enrollments });
    }
  );

  app.get(
    "/students",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STUDENTS, Action.READ),
      ],
    },
    async (request, reply) => {
      const { q } = request.query as { q?: string };
      const search = q?.trim();

      const enrollments = await prisma.studentEnrollment.findMany({
        where: {
          session: { isActive: true },
          status: "ACTIVE",
          ...(search
            ? {
                student: {
                  OR: [
                    { fullName: { contains: search, mode: "insensitive" } },
                    { admissionNo: { contains: search, mode: "insensitive" } },
                  ],
                },
              }
            : {}),
        },
        include: {
          section: { include: { schoolClass: true } },
          student: {
            include: {
              user: { select: { loginId: true } },
              parentLinks: {
                include: {
                  parent: { select: { fullName: true, phone: true } },
                },
              },
            },
          },
        },
        orderBy: [
          { section: { schoolClass: { sortOrder: "asc" } } },
          { section: { name: "asc" } },
          { rollNo: "asc" },
        ],
        take: 100,
      });

      return reply.send({ students: enrollments });
    }
  );

  app.get(
    "/staff",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STAFF, Action.READ),
      ],
    },
    async (_request, reply) => {
      const staff = await prisma.staffProfile.findMany({
        where: { user: { isActive: true } },
        include: {
          user: { select: { loginId: true, role: true, isActive: true } },
        },
        orderBy: { employeeCode: "asc" },
        take: 100,
      });

      return reply.send({ staff });
    }
  );

  app.post(
    "/staff",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STAFF, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const schema = z.object({
        employeeCode: z.string().trim().min(3).max(30),
        fullName: z.string().trim().min(2).max(120),
        role: z.enum([
          "TEACHER",
          "ADMIN",
          "LIBRARIAN",
          "ACCOUNTS",
          "LAB_STAFF",
          "SUPPORT_STAFF",
          "VICE_PRINCIPAL",
        ]),
        designation: z.string().trim().min(2).max(80),
        department: z.string().trim().max(80).optional(),
        phone: z.string().trim().max(20).optional(),
        password: z.string().min(8).max(64).optional().default("KvDwarka@2026"),
      });

      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const d = parsed.data;
      const loginId = `KV-${d.employeeCode.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()}`;
      const passwordHash = await hashPassword(d.password);

      const categoryMap: Record<string, StaffCategory> = {
        TEACHER: StaffCategory.TEACHING,
        ADMIN: StaffCategory.ADMIN,
        VICE_PRINCIPAL: StaffCategory.ADMIN,
        LIBRARIAN: StaffCategory.LIBRARIAN,
        ACCOUNTS: StaffCategory.ACCOUNTS,
        LAB_STAFF: StaffCategory.LAB,
        SUPPORT_STAFF: StaffCategory.SUPPORT,
      };

      const user = await prisma.user.create({
        data: {
          loginId,
          passwordHash,
          role: d.role as PrismaUserRole,
          mustChangePassword: true,
          staffProfile: {
            create: {
              employeeCode: d.employeeCode,
              fullName: d.fullName,
              staffCategory: categoryMap[d.role] ?? StaffCategory.SUPPORT,
              designation: d.designation,
              department: d.department ?? null,
              phone: d.phone ?? null,
            },
          },
        },
        include: { staffProfile: true },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "STAFF_CREATED",
        entityType: "StaffProfile",
        entityId: user.staffProfile!.id,
        newValue: { loginId, role: d.role, fullName: d.fullName },
        request,
      });

      return reply.code(201).send({ user });
    }
  );

  app.post(
    "/students/bulk-import",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STUDENTS, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const parsed = bulkImportStudentsSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.code(400).send({ error: "No active academic session found" });
      }

      const passwordHash = await hashPassword(parsed.data.defaultPassword);
      let importedCount = 0;

      await prisma.$transaction(async (tx) => {
        const classCache = new Map<string, string>();
        const sectionCache = new Map<string, string>();

        for (const row of parsed.data.students) {
          let classId = classCache.get(row.className);
          if (!classId) {
            const cls = await tx.schoolClass.upsert({
              where: { name: row.className },
              update: {},
              create: {
                name: row.className,
                sortOrder: 99,
              },
            });
            classId = cls.id;
            classCache.set(row.className, classId);
          }

          const secKey = `${classId}:${row.sectionName}`;
          let sectionId = sectionCache.get(secKey);
          if (!sectionId) {
            const sec = await tx.section.upsert({
              where: {
                sessionId_classId_name: {
                  sessionId: session.id,
                  classId,
                  name: row.sectionName,
                },
              },
              update: {},
              create: {
                sessionId: session.id,
                classId,
                name: row.sectionName,
              },
            });
            sectionId = sec.id;
            sectionCache.set(secKey, sectionId);
          }

          const studentLoginId = `KV-S-${row.admissionNo.replace(/[^a-zA-Z0-9]/g, "")}`;
          const studentUser = await tx.user.upsert({
            where: { loginId: studentLoginId },
            update: {},
            create: {
              loginId: studentLoginId,
              passwordHash,
              role: PrismaUserRole.STUDENT,
              mustChangePassword: true,
            },
          });

          const student = await tx.student.upsert({
            where: { admissionNo: row.admissionNo },
            update: {
              fullName: row.fullName,
              house: row.house ?? null,
            },
            create: {
              userId: studentUser.id,
              admissionNo: row.admissionNo,
              fullName: row.fullName,
              dob: new Date(row.dob),
              gender: row.gender,
              house: row.house ?? null,
            },
          });

          await tx.studentEnrollment.upsert({
            where: {
              studentId_sessionId: {
                studentId: student.id,
                sessionId: session.id,
              },
            },
            update: {
              sectionId,
              rollNo: row.rollNo,
            },
            create: {
              studentId: student.id,
              sessionId: session.id,
              sectionId,
              rollNo: row.rollNo,
            },
          });

          const parentLoginId = `KV-P-${row.parentPhone.replace(/\D/g, "")}`;
          const parentUser = await tx.user.upsert({
            where: { loginId: parentLoginId },
            update: {},
            create: {
              loginId: parentLoginId,
              passwordHash,
              role: PrismaUserRole.PARENT,
              mustChangePassword: true,
            },
          });

          const parent = await tx.parent.upsert({
            where: { userId: parentUser.id },
            update: {},
            create: {
              userId: parentUser.id,
              fullName: row.parentName,
              phone: row.parentPhone,
            },
          });

          await tx.parentStudentLink.upsert({
            where: {
              parentId_studentId: {
                parentId: parent.id,
                studentId: student.id,
              },
            },
            update: {},
            create: {
              parentId: parent.id,
              studentId: student.id,
              relation: row.relation,
              isPrimary: true,
            },
          });

          importedCount++;
        }
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "STUDENTS_BULK_IMPORTED",
        entityType: "AcademicSession",
        entityId: session.id,
        newValue: { importedCount },
        request,
      });

      return reply.code(201).send({
        ok: true,
        importedCount,
        session: session.name,
      });
    }
  );

  app.delete(
    "/students/:enrollmentId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STUDENTS, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { enrollmentId } = request.params as { enrollmentId: string };
      const enrollment = await prisma.studentEnrollment.findUnique({
        where: { id: enrollmentId },
        include: { student: true },
      });
      if (!enrollment) {
        return reply.code(404).send({ error: "Student enrollment not found" });
      }

      await prisma.studentEnrollment.update({
        where: { id: enrollmentId },
        data: { status: "WITHDRAWN" },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "STUDENT_WITHDRAWN",
        entityType: "StudentEnrollment",
        entityId: enrollmentId,
        oldValue: { fullName: enrollment.student.fullName, status: enrollment.status },
        newValue: { status: "WITHDRAWN" },
        request,
      });

      return reply.send({ ok: true });
    }
  );

  app.delete(
    "/staff/:staffId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STAFF, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { staffId } = request.params as { staffId: string };
      const staff = await prisma.staffProfile.findUnique({
        where: { id: staffId },
      });
      if (!staff) {
        return reply.code(404).send({ error: "Staff profile not found" });
      }
      if (staff.userId === request.authUser!.id) {
        return reply.code(400).send({ error: "Cannot remove your own active account" });
      }

      await prisma.user.update({
        where: { id: staff.userId },
        data: { isActive: false },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "STAFF_DEACTIVATED",
        entityType: "StaffProfile",
        entityId: staffId,
        newValue: { fullName: staff.fullName, isActive: false },
        request,
      });

      return reply.send({ ok: true });
    }
  );

  app.post(
    "/sections",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ACADEMICS, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const schema = z.object({
        className: z.string().trim().min(1).max(10),
        sectionName: z.string().trim().min(1).max(5).toUpperCase(),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.code(400).send({ error: "No active academic session" });
      }

      const cls = await prisma.schoolClass.upsert({
        where: { name: parsed.data.className },
        update: {},
        create: { name: parsed.data.className, sortOrder: 99 },
      });

      const section = await prisma.section.upsert({
        where: {
          sessionId_classId_name: {
            sessionId: session.id,
            classId: cls.id,
            name: parsed.data.sectionName,
          },
        },
        update: {},
        create: {
          sessionId: session.id,
          classId: cls.id,
          name: parsed.data.sectionName,
        },
        include: { schoolClass: true },
      });

      return reply.code(201).send({ section });
    }
  );

  app.post(
    "/subjects",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ACADEMICS, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const schema = z.object({
        code: z.string().trim().min(2).max(20).toUpperCase(),
        name: z.string().trim().min(2).max(80),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const subject = await prisma.subject.upsert({
        where: { code: parsed.data.code },
        update: { name: parsed.data.name },
        create: { code: parsed.data.code, name: parsed.data.name },
      });

      return reply.code(201).send({ subject });
    }
  );

  app.post(
    "/users/:loginId/reset-password",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.USERS, Action.UPDATE),
      ],
    },
    async (request, reply) => {
      const { loginId } = request.params as { loginId: string };
      const user = await prisma.user.findUnique({ where: { loginId } });
      if (!user) {
        return reply.code(404).send({ error: "User not found" });
      }

      const passwordHash = await hashPassword("KvDwarka@2026");
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, mustChangePassword: true },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "USER_PASSWORD_RESET",
        entityType: "User",
        entityId: user.id,
        newValue: { loginId },
        request,
      });

      return reply.send({ ok: true, loginId });
    }
  );

  app.patch(
    "/sections/:sectionId/class-teacher",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ACADEMICS, Action.UPDATE),
      ],
    },
    async (request, reply) => {
      const { sectionId } = request.params as { sectionId: string };
      const { teacherId } = request.body as { teacherId: string | null };

      const section = await prisma.section.update({
        where: { id: sectionId },
        data: { classTeacherId: teacherId },
        include: {
          schoolClass: true,
          classTeacher: { select: { fullName: true } },
        },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "CLASS_TEACHER_ASSIGNED",
        entityType: "Section",
        entityId: sectionId,
        newValue: { teacherId },
        request,
      });

      return reply.send({ section });
    }
  );

  app.post(
    "/students/promote",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.STUDENTS, Action.UPDATE),
      ],
    },
    async (request, reply) => {
      const schema = z.object({
        fromSectionId: z.string().min(1),
        toSectionId: z.string().min(1),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }
      if (parsed.data.fromSectionId === parsed.data.toSectionId) {
        return reply.code(400).send({ error: "Source and target sections must differ" });
      }

      const result = await prisma.studentEnrollment.updateMany({
        where: { sectionId: parsed.data.fromSectionId, status: "ACTIVE" },
        data: { sectionId: parsed.data.toSectionId },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "STUDENTS_BULK_PROMOTED",
        entityType: "Section",
        entityId: parsed.data.toSectionId,
        newValue: {
          fromSectionId: parsed.data.fromSectionId,
          movedCount: result.count,
        },
        request,
      });

      return reply.send({ ok: true, movedCount: result.count });
    }
  );
}
