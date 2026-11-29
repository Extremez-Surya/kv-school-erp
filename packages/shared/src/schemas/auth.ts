import { z } from "zod";
import { UserRole } from "../roles.js";

export const loginSchema = z.object({
  loginId: z
    .string()
    .trim()
    .min(3, "Login ID must be at least 3 characters")
    .max(64),
  password: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(20),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6).max(128),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128),
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const userRoleValues = Object.values(UserRole) as [
  UserRole,
  ...UserRole[],
];

export const createUserSchema = z.object({
  loginId: z.string().trim().min(3).max(64),
  password: z.string().min(8).max(128),
  role: z.enum(userRoleValues),
  mustChangePassword: z.boolean().optional().default(true),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export interface AuthUserSummary {
  id: string;
  loginId: string;
  role: UserRole;
  displayName: string;
  mustChangePassword: boolean;
}
