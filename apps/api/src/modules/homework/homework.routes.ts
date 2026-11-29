import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Action, Resource } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

const createMaterialSchema = z.object({
  sectionId: z.string().min(1),
  subjectId: z.string().min(1),
  type: z.enum(["HOMEWORK", "NOTES", "SYLLABUS"]).default("HOMEWORK"),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(3).max(3000),
  attachmentUrl: z.string().url().optional().or(z.literal("")),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function homeworkRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.HOMEWORK, Action.READ),
      ],
    },
    async (request, reply) => {
      const { sectionId } = request.query as { sectionId?: string };
      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.send({ materials: [] });
      }

      const materials = await prisma.studyMaterial.findMany({
        where: {
          sessionId: session.id,
          ...(sectionId ? { sectionId } : {}),
        },
        include: {
          section: { include: { schoolClass: true } },
          subject: { select: { name: true, code: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      return reply.send({ materials });
    }
  );

  app.post(
    "/",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.HOMEWORK, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const parsed = createMaterialSchema.safeParse(request.body);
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
      const material = await prisma.studyMaterial.create({
        data: {
          sessionId: session.id,
          sectionId: data.sectionId,
          subjectId: data.subjectId,
          type: data.type,
          title: data.title,
          description: data.description,
          attachmentUrl: data.attachmentUrl || null,
          dueDate: data.dueDate ? new Date(`${data.dueDate}T00:00:00.000Z`) : null,
          createdById: request.authUser!.id,
        },
        include: {
          section: { include: { schoolClass: true } },
          subject: { select: { name: true, code: true } },
        },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "STUDY_MATERIAL_CREATED",
        entityType: "StudyMaterial",
        entityId: material.id,
        newValue: { title: material.title, type: material.type },
        request,
      });

      return reply.code(201).send({ material });
    }
  );

  app.delete(
    "/:id",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.HOMEWORK, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.studyMaterial.findUnique({ where: { id } });
      if (!existing) {
        return reply.code(404).send({ error: "Material not found" });
      }

      await prisma.studyMaterial.delete({ where: { id } });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "STUDY_MATERIAL_DELETED",
        entityType: "StudyMaterial",
        entityId: id,
        oldValue: { title: existing.title },
        request,
      });

      return reply.send({ ok: true });
    }
  );
}
