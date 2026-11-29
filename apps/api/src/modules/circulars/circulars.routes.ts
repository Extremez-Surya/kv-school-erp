import type { FastifyInstance } from "fastify";
import { Action, Resource, UserRole, createCircularSchema } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

export async function circularsRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.CIRCULARS, Action.READ),
      ],
    },
    async (request, reply) => {
      const authUser = request.authUser!;
      const canSeeDrafts = (
        [UserRole.CEO, UserRole.PRINCIPAL, UserRole.VICE_PRINCIPAL, UserRole.ADMIN] as string[]
      ).includes(authUser.role);

      const circulars = await prisma.circular.findMany({
        where: canSeeDrafts ? undefined : { status: "PUBLISHED" },
        include: {
          createdBy: { select: { loginId: true, role: true } },
          approvedBy: { select: { loginId: true, role: true } },
          _count: { select: { readReceipts: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      });

      return reply.send({ circulars });
    }
  );

  app.post(
    "/",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.CIRCULARS, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const parsed = createCircularSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });
      if (!session) {
        return reply.code(400).send({ error: "No active academic session" });
      }

      const authUser = request.authUser!;
      const isPrincipal =
        authUser.role === UserRole.PRINCIPAL || authUser.role === UserRole.CEO;

      const circular = await prisma.circular.create({
        data: {
          sessionId: session.id,
          title: parsed.data.title,
          body: parsed.data.body,
          audience: parsed.data.audience,
          status: isPrincipal
            ? "PUBLISHED"
            : parsed.data.submitForApproval
              ? "PENDING_APPROVAL"
              : "DRAFT",
          createdById: authUser.id,
          approvedById: isPrincipal ? authUser.id : null,
          publishedAt: isPrincipal ? new Date() : null,
        },
      });

      await writeAuditLog({
        actorUserId: authUser.id,
        action: "CIRCULAR_CREATED",
        entityType: "Circular",
        entityId: circular.id,
        newValue: { title: circular.title, status: circular.status },
        request,
      });

      return reply.code(201).send({ circular });
    }
  );

  app.post(
    "/:id/approve",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.CIRCULARS, Action.APPROVE),
      ],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const authUser = request.authUser!;

      const circular = await prisma.circular.update({
        where: { id },
        data: {
          status: "PUBLISHED",
          approvedById: authUser.id,
          publishedAt: new Date(),
        },
      });

      await writeAuditLog({
        actorUserId: authUser.id,
        action: "CIRCULAR_APPROVED",
        entityType: "Circular",
        entityId: circular.id,
        newValue: { status: "PUBLISHED" },
        request,
      });

      return reply.send({ circular });
    }
  );

  app.post(
    "/:id/read",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.CIRCULARS, Action.READ),
      ],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const authUser = request.authUser!;

      await prisma.circularReadReceipt.upsert({
        where: {
          circularId_userId: {
            circularId: id,
            userId: authUser.id,
          },
        },
        update: {},
        create: {
          circularId: id,
          userId: authUser.id,
        },
      });

      return reply.send({ ok: true });
    }
  );

  app.delete(
    "/:id",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.CIRCULARS, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.circular.findUnique({ where: { id } });
      if (!existing) {
        return reply.code(404).send({ error: "Circular not found" });
      }

      await prisma.circular.delete({ where: { id } });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "CIRCULAR_DELETED",
        entityType: "Circular",
        entityId: id,
        oldValue: { title: existing.title },
        request,
      });

      return reply.send({ ok: true });
    }
  );
}
