import type { FastifyInstance } from "fastify";
import {
  changePasswordSchema,
  loginSchema,
  refreshTokenSchema,
  type UserRole,
} from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { hashPassword, hashToken, verifyPassword } from "../../lib/crypto.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../lib/jwt.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate } from "../../middleware/auth.js";

function resolveDisplayName(user: {
  loginId: string;
  staffProfile?: { fullName: string } | null;
  studentProfile?: { fullName: string } | null;
  parentProfile?: { fullName: string } | null;
}): string {
  return (
    user.staffProfile?.fullName ??
    user.studentProfile?.fullName ??
    user.parentProfile?.fullName ??
    user.loginId
  );
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post("/login", async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }

    const { loginId, password } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { loginId },
      include: {
        staffProfile: { select: { fullName: true } },
        studentProfile: { select: { fullName: true } },
        parentProfile: { select: { fullName: true } },
      },
    });

    if (!user || !user.isActive) {
      await writeAuditLog({
        action: "AUTH_LOGIN_FAILED",
        entityType: "User",
        entityId: loginId,
        request,
      });
      return reply.code(401).send({ error: "Invalid credentials" });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      await writeAuditLog({
        actorUserId: user.id,
        action: "AUTH_LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        request,
      });
      return reply.code(401).send({ error: "Invalid credentials" });
    }

    const role = user.role as UserRole;
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken({ sub: user.id, loginId: user.loginId, role }),
      signRefreshToken(user.id),
    ]);

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await prisma.$transaction([
      prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(refreshToken),
          expiresAt,
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
    ]);

    await writeAuditLog({
      actorUserId: user.id,
      action: "AUTH_LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      request,
    });

    return reply.send({
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        loginId: user.loginId,
        role,
        displayName: resolveDisplayName(user),
        mustChangePassword: user.mustChangePassword,
      },
    });
  });

  app.post("/refresh", async (request, reply) => {
    const parsed = refreshTokenSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }

    const { refreshToken } = parsed.data;
    let sub: string;
    try {
      ({ sub } = await verifyRefreshToken(refreshToken));
    } catch {
      return reply.code(401).send({ error: "Invalid refresh token" });
    }

    const tokenHash = hashToken(refreshToken);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !stored ||
      stored.revokedAt ||
      stored.expiresAt < new Date() ||
      stored.userId !== sub ||
      !stored.user.isActive
    ) {
      return reply.code(401).send({ error: "Refresh token revoked or expired" });
    }

    const role = stored.user.role as UserRole;
    const [newAccessToken, newRefreshToken] = await Promise.all([
      signAccessToken({ sub: stored.user.id, loginId: stored.user.loginId, role }),
      signRefreshToken(stored.user.id),
    ]);

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: {
          userId: stored.user.id,
          tokenHash: hashToken(newRefreshToken),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      }),
    ]);

    return reply.send({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  });

  app.post("/logout", async (request, reply) => {
    const parsed = refreshTokenSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.flatten() });
    }

    const tokenHash = hashToken(parsed.data.refreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return reply.send({ ok: true });
  });

  app.post(
    "/change-password",
    { preHandler: [authenticate] },
    async (request, reply) => {
      const parsed = changePasswordSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const authUser = request.authUser!;
      const user = await prisma.user.findUnique({ where: { id: authUser.id } });
      if (!user) {
        return reply.code(404).send({ error: "User not found" });
      }

      const valid = await verifyPassword(
        parsed.data.currentPassword,
        user.passwordHash
      );
      if (!valid) {
        return reply.code(401).send({ error: "Current password is incorrect" });
      }

      const newHash = await hashPassword(parsed.data.newPassword);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash, mustChangePassword: false },
        }),
        prisma.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ]);

      await writeAuditLog({
        actorUserId: user.id,
        action: "AUTH_PASSWORD_CHANGED",
        entityType: "User",
        entityId: user.id,
        request,
      });

      return reply.send({ ok: true });
    }
  );

  app.get("/me", { preHandler: [authenticate] }, async (request, reply) => {
    const authUser = request.authUser!;
    const user = await prisma.user.findUnique({
      where: { id: authUser.id },
      include: {
        staffProfile: true,
        studentProfile: {
          include: {
            enrollments: {
              where: { session: { isActive: true } },
              include: { section: { include: { schoolClass: true } } },
            },
          },
        },
        parentProfile: {
          include: {
            studentLinks: {
              include: {
                student: {
                  include: {
                    enrollments: {
                      where: { session: { isActive: true } },
                      include: { section: { include: { schoolClass: true } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      return reply.code(404).send({ error: "User not found" });
    }

    return reply.send({
      id: user.id,
      loginId: user.loginId,
      role: user.role,
      displayName: resolveDisplayName(user),
      mustChangePassword: user.mustChangePassword,
      staffProfile: user.staffProfile,
      studentProfile: user.studentProfile,
      parentProfile: user.parentProfile,
    });
  });
}
