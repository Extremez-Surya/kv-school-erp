import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@kv/shared";
import { env } from "./env.js";

const accessKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const refreshKey = new TextEncoder().encode(env.JWT_REFRESH_SECRET);

export interface AccessTokenPayload {
  sub: string;
  loginId: string;
  role: UserRole;
}

export async function signAccessToken(payload: AccessTokenPayload): Promise<string> {
  return new SignJWT({ loginId: payload.loginId, role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(env.JWT_ACCESS_TTL)
    .sign(accessKey);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(token, accessKey);
  if (!payload.sub || typeof payload.loginId !== "string" || typeof payload.role !== "string") {
    throw new Error("Invalid access token payload");
  }
  return {
    sub: payload.sub,
    loginId: payload.loginId,
    role: payload.role as UserRole,
  };
}

export async function signRefreshToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(env.JWT_REFRESH_TTL)
    .sign(refreshKey);
}

export async function verifyRefreshToken(token: string): Promise<{ sub: string }> {
  const { payload } = await jwtVerify(token, refreshKey);
  if (!payload.sub) {
    throw new Error("Invalid refresh token payload");
  }
  return { sub: payload.sub };
}
