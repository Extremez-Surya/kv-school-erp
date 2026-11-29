import type { FastifyInstance } from "fastify";
import { Action, Resource } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

export async function auditRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.AUDIT_LOGS, Action.READ),
      ],
    },
    async (request, reply) => {
      const query = request.query as {
        entityType?: string;
        limit?: string;
      };
      const limit = Math.min(Number(query.limit ?? 50) || 50, 200);

      const logs = await prisma.auditLog.findMany({
        where: query.entityType ? { entityType: query.entityType } : undefined,
        orderBy: { createdAt: "desc" },
        take: limit,
        include: {
          actor: { select: { id: true, loginId: true, role: true } },
        },
      });

      return reply.send({ logs });
    }
  );
}
