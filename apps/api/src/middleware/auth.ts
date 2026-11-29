import type { FastifyReply, FastifyRequest } from "fastify";
import { hasPermission, type Action, type Resource, type UserRole } from "@kv/shared";
import { verifyAccessToken } from "../lib/jwt.js";

export interface AuthenticatedUser {
  id: string;
  loginId: string;
  role: UserRole;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
  }
}

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const header = request.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    reply.code(401).send({ error: "Missing or invalid Authorization header" });
    return;
  }

  const token = header.slice(7).trim();
  try {
    const payload = await verifyAccessToken(token);
    request.authUser = {
      id: payload.sub,
      loginId: payload.loginId,
      role: payload.role,
    };
  } catch {
    reply.code(401).send({ error: "Invalid or expired access token" });
  }
}

export function requirePermission(resource: Resource, action: Action) {
  return async function permissionGuard(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    if (!request.authUser) {
      reply.code(401).send({ error: "Unauthenticated" });
      return;
    }

    if (!hasPermission(request.authUser.role, resource, action)) {
      reply.code(403).send({
        error: "Forbidden",
        message: `Role ${request.authUser.role} cannot ${action} ${resource}`,
      });
    }
  };
}
