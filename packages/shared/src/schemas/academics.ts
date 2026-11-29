import { z } from "zod";

export const AttendanceStatus = {
  PRESENT: "PRESENT",
  ABSENT: "ABSENT",
  LATE: "LATE",
  HALF_DAY: "HALF_DAY",
} as const;

export type AttendanceStatus =
  (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

export const bulkStudentRowSchema = z.object({
  admissionNo: z.string().trim().min(2).max(40),
  fullName: z.string().trim().min(2).max(120),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "DOB must be YYYY-MM-DD"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  className: z.string().trim().min(1).max(10),
  sectionName: z.string().trim().min(1).max(5),
  rollNo: z.coerce.number().int().min(1).max(200),
  house: z.string().trim().max(30).optional(),
  parentName: z.string().trim().min(2).max(120),
  parentPhone: z.string().trim().min(10).max(15),
  relation: z.enum(["FATHER", "MOTHER", "GUARDIAN"]).default("FATHER"),
});

export const bulkImportStudentsSchema = z.object({
  students: z.array(bulkStudentRowSchema).min(1).max(500),
  defaultPassword: z.string().min(8).max(64).optional().default("KvDwarka@2026"),
});

export type BulkImportStudentsInput = z.infer<typeof bulkImportStudentsSchema>;

export const markAttendanceSchema = z.object({
  sectionId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  records: z
    .array(
      z.object({
        studentEnrollmentId: z.string().min(1),
        status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY"]),
        remarks: z.string().max(200).optional(),
      })
    )
    .min(1)
    .max(100),
});

export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;

export const createCircularSchema = z.object({
  title: z.string().trim().min(3).max(200),
  body: z.string().trim().min(5).max(5000),
  audience: z
    .enum(["ALL", "TEACHERS", "PARENTS", "STUDENTS", "STAFF"])
    .default("ALL"),
  submitForApproval: z.boolean().optional().default(true),
});

export type CreateCircularInput = z.infer<typeof createCircularSchema>;
