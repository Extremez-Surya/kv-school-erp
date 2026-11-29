import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Action, Resource, UserRole } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

function computeCbseGrade(pct: number): { grade: string; point: number } {
  if (pct >= 91) return { grade: "A1", point: 8 };
  if (pct >= 81) return { grade: "A2", point: 7 };
  if (pct >= 71) return { grade: "B1", point: 6 };
  if (pct >= 61) return { grade: "B2", point: 5 };
  if (pct >= 51) return { grade: "C1", point: 4 };
  if (pct >= 41) return { grade: "C2", point: 3 };
  if (pct >= 33) return { grade: "D", point: 2 };
  return { grade: "E", point: 0 };
}

const createExamSchema = z.object({
  name: z.string().trim().min(2).max(80),
  maxMarks: z.coerce.number().int().min(10).max(500).default(100),
});

const saveMarksSchema = z.object({
  sectionId: z.string().min(1),
  subjectId: z.string().min(1),
  entries: z
    .array(
      z.object({
        studentEnrollmentId: z.string().min(1),
        obtainedMarks: z.coerce.number().min(0).max(500),
        remarks: z.string().max(200).optional(),
      })
    )
    .min(1)
    .max(100),
});

export async function examsRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/",
    {
      preHandler: [authenticate, requirePermission(Resource.EXAMS, Action.READ)],
    },
    async (_request, reply) => {
      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.send({ exams: [] });
      }

      let exams = await prisma.exam.findMany({
        where: { sessionId: session.id },
        orderBy: { createdAt: "asc" },
      });

      if (exams.length === 0) {
        const defaultExam = await prisma.exam.create({
          data: {
            sessionId: session.id,
            name: "PT-1 (Periodic Test 1)",
            maxMarks: 100,
          },
        });
        exams = [defaultExam];
      }

      return reply.send({ exams });
    }
  );

  app.post(
    "/",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.EXAMS, Action.APPROVE),
      ],
    },
    async (request, reply) => {
      const parsed = createExamSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.code(400).send({ error: "No active academic session" });
      }

      const exam = await prisma.exam.create({
        data: {
          sessionId: session.id,
          name: parsed.data.name,
          maxMarks: parsed.data.maxMarks,
        },
      });

      return reply.code(201).send({ exam });
    }
  );

  app.get(
    "/:examId/marks",
    {
      preHandler: [authenticate, requirePermission(Resource.EXAMS, Action.READ)],
    },
    async (request, reply) => {
      const { examId } = request.params as { examId: string };
      const { sectionId, subjectId } = request.query as {
        sectionId?: string;
        subjectId?: string;
      };

      const exam = await prisma.exam.findUnique({ where: { id: examId } });
      if (!exam || !sectionId || !subjectId) {
        return reply.code(400).send({ error: "examId, sectionId, subjectId required" });
      }

      const enrollments = await prisma.studentEnrollment.findMany({
        where: { sectionId, status: "ACTIVE" },
        include: {
          student: { select: { admissionNo: true, fullName: true } },
          examMarks: {
            where: { examId, subjectId },
            take: 1,
          },
        },
        orderBy: { rollNo: "asc" },
      });

      let totalPoints = 0;
      let gradedCount = 0;
      let passedCount = 0;

      const rows = enrollments.map((e) => {
        const mark = e.examMarks[0];
        if (mark) {
          const pct = (mark.obtainedMarks / mark.maxMarks) * 100;
          const { point } = computeCbseGrade(pct);
          totalPoints += point;
          gradedCount++;
          if (pct >= 33) passedCount++;
        }

        return {
          enrollmentId: e.id,
          rollNo: e.rollNo,
          admissionNo: e.student.admissionNo,
          fullName: e.student.fullName,
          obtainedMarks: mark?.obtainedMarks ?? null,
          maxMarks: mark?.maxMarks ?? exam.maxMarks,
          grade: mark?.grade ?? null,
          remarks: mark?.remarks ?? null,
        };
      });

      const performanceIndex =
        gradedCount > 0
          ? Math.round((totalPoints / (gradedCount * 8)) * 1000) / 10
          : 0;
      const passPercentage =
        gradedCount > 0 ? Math.round((passedCount / gradedCount) * 1000) / 10 : 0;

      return reply.send({
        exam,
        analytics: {
          gradedCount,
          performanceIndex,
          passPercentage,
        },
        rows,
      });
    }
  );

  app.post(
    "/:examId/marks",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.EXAMS, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const { examId } = request.params as { examId: string };
      const parsed = saveMarksSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const exam = await prisma.exam.findUnique({ where: { id: examId } });
      if (!exam) {
        return reply.code(404).send({ error: "Exam not found" });
      }

      const authUser = request.authUser!;
      const { subjectId, entries } = parsed.data;

      await prisma.$transaction(
        entries.map((entry) => {
          const clamped = Math.min(entry.obtainedMarks, exam.maxMarks);
          const pct = (clamped / exam.maxMarks) * 100;
          const { grade } = computeCbseGrade(pct);

          return prisma.examMark.upsert({
            where: {
              examId_studentEnrollmentId_subjectId: {
                examId,
                studentEnrollmentId: entry.studentEnrollmentId,
                subjectId,
              },
            },
            update: {
              obtainedMarks: clamped,
              maxMarks: exam.maxMarks,
              grade,
              remarks: entry.remarks ?? null,
              enteredById: authUser.id,
            },
            create: {
              examId,
              studentEnrollmentId: entry.studentEnrollmentId,
              subjectId,
              obtainedMarks: clamped,
              maxMarks: exam.maxMarks,
              grade,
              remarks: entry.remarks ?? null,
              enteredById: authUser.id,
            },
          });
        })
      );

      await writeAuditLog({
        actorUserId: authUser.id,
        action: "EXAM_MARKS_SAVED",
        entityType: "Exam",
        entityId: examId,
        newValue: { subjectId, count: entries.length },
        request,
      });

      return reply.send({ ok: true, savedCount: entries.length });
    }
  );

  app.post(
    "/:examId/publish",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.EXAMS, Action.APPROVE),
      ],
    },
    async (request, reply) => {
      const { examId } = request.params as { examId: string };
      const exam = await prisma.exam.update({
        where: { id: examId },
        data: { isPublished: true },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "EXAM_RESULTS_PUBLISHED",
        entityType: "Exam",
        entityId: exam.id,
        newValue: { isPublished: true },
        request,
      });

      return reply.send({ exam });
    }
  );

  app.get(
    "/my-results",
    {
      preHandler: [authenticate, requirePermission(Resource.EXAMS, Action.READ)],
    },
    async (request, reply) => {
      const authUser = request.authUser!;
      let studentIds: string[] = [];

      if (authUser.role === UserRole.STUDENT) {
        const s = await prisma.student.findUnique({
          where: { userId: authUser.id },
          select: { id: true },
        });
        if (s) studentIds = [s.id];
      } else if (authUser.role === UserRole.PARENT) {
        const links = await prisma.parentStudentLink.findMany({
          where: { parent: { userId: authUser.id } },
          select: { studentId: true },
        });
        studentIds = links.map((l) => l.studentId);
      }

      const enrollments = await prisma.studentEnrollment.findMany({
        where: {
          studentId: { in: studentIds },
          session: { isActive: true },
        },
        include: {
          student: { select: { fullName: true, admissionNo: true } },
          section: { include: { schoolClass: true } },
          examMarks: {
            where: { exam: { isPublished: true } },
            include: { exam: true, subject: true },
          },
        },
      });

      return reply.send({ results: enrollments });
    }
  );

  app.get(
    "/student/:enrollmentId",
    {
      preHandler: [authenticate, requirePermission(Resource.EXAMS, Action.READ)],
    },
    async (request, reply) => {
      const { enrollmentId } = request.params as { enrollmentId: string };
      const marks = await prisma.examMark.findMany({
        where: { studentEnrollmentId: enrollmentId },
        include: {
          exam: { select: { name: true, maxMarks: true, isPublished: true } },
          subject: { select: { name: true, code: true } },
        },
        orderBy: [{ exam: { createdAt: "asc" } }, { subject: { name: "asc" } }],
      });

      return reply.send({ marks });
    }
  );

  app.delete(
    "/:examId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.EXAMS, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { examId } = request.params as { examId: string };
      await prisma.exam.delete({ where: { id: examId } });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "EXAM_DELETED",
        entityType: "Exam",
        entityId: examId,
        request,
      });

      return reply.send({ ok: true });
    }
  );

  app.delete(
    "/:examId/marks/:enrollmentId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.EXAMS, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { examId, enrollmentId } = request.params as {
        examId: string;
        enrollmentId: string;
      };
      const { subjectId } = request.query as { subjectId?: string };
      if (!subjectId) {
        return reply.code(400).send({ error: "subjectId required" });
      }

      await prisma.examMark.deleteMany({
        where: { examId, studentEnrollmentId: enrollmentId, subjectId },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "EXAM_MARK_CLEARED",
        entityType: "ExamMark",
        entityId: `${examId}:${enrollmentId}:${subjectId}`,
        request,
      });

      return reply.send({ ok: true });
    }
  );
}
