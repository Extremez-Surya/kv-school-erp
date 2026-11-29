import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Action, Resource, UserRole } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { writeAuditLog } from "../../lib/audit.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

const leaveSchema = z.object({
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(3).max(500),
});

const bookSchema = z.object({
  isbn: z.string().max(30).optional(),
  title: z.string().trim().min(2).max(160),
  author: z.string().trim().min(2).max(120),
  totalCopies: z.coerce.number().int().min(1).max(500).default(1),
});

const issueBookSchema = z.object({
  bookId: z.string().min(1),
  borrowerId: z.string().trim().min(3).max(64),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const feeSchema = z.object({
  admissionNo: z.string().trim().min(2).max(40),
  studentName: z.string().trim().min(2).max(120),
  quarter: z.string().trim().min(2).max(40),
  vvnAmount: z.coerce.number().min(0).default(1500),
  tuitionFee: z.coerce.number().min(0).default(0),
});

const assetSchema = z.object({
  assetCode: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  labName: z.string().trim().min(2).max(80),
  quantity: z.coerce.number().int().min(1).max(1000).default(1),
  condition: z.enum(["GOOD", "NEEDS_REPAIR", "DAMAGED"]).default("GOOD"),
});

export async function operationsRoutes(app: FastifyInstance): Promise<void> {
  // ---------------- LEAVES ----------------
  app.get(
    "/leaves",
    {
      preHandler: [authenticate, requirePermission(Resource.LEAVES, Action.READ)],
    },
    async (request, reply) => {
      const authUser = request.authUser!;
      const canSeeAll = (
        [UserRole.CEO, UserRole.PRINCIPAL, UserRole.VICE_PRINCIPAL, UserRole.ADMIN] as string[]
      ).includes(authUser.role);

      const leaves = await prisma.leaveRequest.findMany({
        where: canSeeAll ? undefined : { applicantUserId: authUser.id },
        orderBy: { createdAt: "desc" },
        take: 50,
      });

      return reply.send({ leaves });
    }
  );

  app.post(
    "/leaves",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.LEAVES, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const parsed = leaveSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const authUser = request.authUser!;
      const user = await prisma.user.findUnique({
        where: { id: authUser.id },
        include: {
          staffProfile: { select: { fullName: true } },
          parentProfile: { select: { fullName: true } },
        },
      });

      const applicantName =
        user?.staffProfile?.fullName ??
        user?.parentProfile?.fullName ??
        authUser.loginId;

      const leave = await prisma.leaveRequest.create({
        data: {
          applicantUserId: authUser.id,
          applicantName,
          applicantRole: authUser.role,
          fromDate: new Date(`${parsed.data.fromDate}T00:00:00.000Z`),
          toDate: new Date(`${parsed.data.toDate}T00:00:00.000Z`),
          reason: parsed.data.reason,
        },
      });

      await writeAuditLog({
        actorUserId: authUser.id,
        action: "LEAVE_APPLIED",
        entityType: "LeaveRequest",
        entityId: leave.id,
        newValue: { fromDate: parsed.data.fromDate, toDate: parsed.data.toDate },
        request,
      });

      return reply.code(201).send({ leave });
    }
  );

  app.post(
    "/leaves/:id/decision",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.LEAVES, Action.APPROVE),
      ],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { status } = request.body as { status: "APPROVED" | "REJECTED" };
      if (status !== "APPROVED" && status !== "REJECTED") {
        return reply.code(400).send({ error: "Status must be APPROVED or REJECTED" });
      }

      const leave = await prisma.leaveRequest.update({
        where: { id },
        data: { status, reviewedById: request.authUser!.id },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: `LEAVE_${status}`,
        entityType: "LeaveRequest",
        entityId: id,
        request,
      });

      return reply.send({ leave });
    }
  );

  app.delete(
    "/leaves/:id",
    { preHandler: [authenticate] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.leaveRequest.findUnique({ where: { id } });
      if (!existing) {
        return reply.code(404).send({ error: "Leave request not found" });
      }
      const authUser = request.authUser!;
      const isLeader = (
        [UserRole.CEO, UserRole.PRINCIPAL, UserRole.VICE_PRINCIPAL, UserRole.ADMIN] as string[]
      ).includes(authUser.role);
      if (!isLeader && existing.applicantUserId !== authUser.id) {
        return reply.code(403).send({ error: "Forbidden" });
      }

      await prisma.leaveRequest.update({
        where: { id },
        data: { status: "CANCELLED" },
      });

      await writeAuditLog({
        actorUserId: authUser.id,
        action: "LEAVE_CANCELLED",
        entityType: "LeaveRequest",
        entityId: id,
        request,
      });

      return reply.send({ ok: true });
    }
  );

  // ---------------- LIBRARY ----------------
  app.get(
    "/library",
    {
      preHandler: [authenticate, requirePermission(Resource.LIBRARY, Action.READ)],
    },
    async (_request, reply) => {
      const [books, transactions] = await Promise.all([
        prisma.libraryBook.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
        prisma.libraryTransaction.findMany({
          where: { returnedAt: null },
          include: { book: { select: { title: true } } },
          orderBy: { issuedAt: "desc" },
          take: 50,
        }),
      ]);
      return reply.send({ books, activeIssues: transactions });
    }
  );

  app.post(
    "/library/books",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.LIBRARY, Action.CREATE),
      ],
    },
    async (request, reply) => {
      const parsed = bookSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const book = await prisma.libraryBook.create({
        data: {
          isbn: parsed.data.isbn ?? null,
          title: parsed.data.title,
          author: parsed.data.author,
          totalCopies: parsed.data.totalCopies,
          availableCopies: parsed.data.totalCopies,
        },
      });
      return reply.code(201).send({ book });
    }
  );

  app.post(
    "/library/issue",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.LIBRARY, Action.UPDATE),
      ],
    },
    async (request, reply) => {
      const parsed = issueBookSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const book = await prisma.libraryBook.findUnique({
        where: { id: parsed.data.bookId },
      });
      if (!book || book.availableCopies < 1) {
        return reply.code(400).send({ error: "Book not available" });
      }

      const [tx] = await prisma.$transaction([
        prisma.libraryTransaction.create({
          data: {
            bookId: book.id,
            borrowerId: parsed.data.borrowerId,
            dueDate: new Date(`${parsed.data.dueDate}T00:00:00.000Z`),
          },
        }),
        prisma.libraryBook.update({
          where: { id: book.id },
          data: { availableCopies: { decrement: 1 } },
        }),
      ]);

      return reply.code(201).send({ transaction: tx });
    }
  );

  app.post(
    "/library/return/:txId",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.LIBRARY, Action.UPDATE),
      ],
    },
    async (request, reply) => {
      const { txId } = request.params as { txId: string };
      const tx = await prisma.libraryTransaction.findUnique({ where: { id: txId } });
      if (!tx || tx.returnedAt) {
        return reply.code(404).send({ error: "Active issue not found" });
      }

      await prisma.$transaction([
        prisma.libraryTransaction.update({
          where: { id: txId },
          data: { returnedAt: new Date() },
        }),
        prisma.libraryBook.update({
          where: { id: tx.bookId },
          data: { availableCopies: { increment: 1 } },
        }),
      ]);

      return reply.send({ ok: true });
    }
  );

  app.delete(
    "/library/books/:id",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.LIBRARY, Action.DELETE),
      ],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await prisma.libraryBook.delete({ where: { id } });
      return reply.send({ ok: true });
    }
  );

  // ---------------- ACCOUNTS / VVN FEES ----------------
  app.get(
    "/fees",
    {
      preHandler: [authenticate, requirePermission(Resource.FEES, Action.READ)],
    },
    async (_request, reply) => {
      const receipts = await prisma.feeReceipt.findMany({
        orderBy: { paidAt: "desc" },
        take: 100,
      });
      return reply.send({ receipts });
    }
  );

  app.post(
    "/fees",
    {
      preHandler: [authenticate, requirePermission(Resource.FEES, Action.CREATE)],
    },
    async (request, reply) => {
      const parsed = feeSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const d = parsed.data;
      const receipt = await prisma.feeReceipt.create({
        data: {
          receiptNo: `KV-VVN-${Date.now().toString().slice(-6)}`,
          admissionNo: d.admissionNo,
          studentName: d.studentName,
          quarter: d.quarter,
          vvnAmount: d.vvnAmount,
          tuitionFee: d.tuitionFee,
          totalAmount: d.vvnAmount + d.tuitionFee,
          recordedBy: request.authUser!.loginId,
        },
      });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "FEE_RECEIPT_CREATED",
        entityType: "FeeReceipt",
        entityId: receipt.id,
        newValue: { receiptNo: receipt.receiptNo, totalAmount: receipt.totalAmount },
        request,
      });

      return reply.code(201).send({ receipt });
    }
  );

  app.delete(
    "/fees/:id",
    {
      preHandler: [authenticate, requirePermission(Resource.FEES, Action.DELETE)],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await prisma.feeReceipt.delete({ where: { id } });

      await writeAuditLog({
        actorUserId: request.authUser!.id,
        action: "FEE_RECEIPT_CANCELLED",
        entityType: "FeeReceipt",
        entityId: id,
        request,
      });

      return reply.send({ ok: true });
    }
  );

  // ---------------- LAB & IT ASSETS ----------------
  app.get(
    "/labs",
    {
      preHandler: [authenticate, requirePermission(Resource.LABS, Action.READ)],
    },
    async (_request, reply) => {
      const assets = await prisma.labAsset.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return reply.send({ assets });
    }
  );

  app.post(
    "/labs",
    {
      preHandler: [authenticate, requirePermission(Resource.LABS, Action.CREATE)],
    },
    async (request, reply) => {
      const parsed = assetSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: parsed.error.flatten() });
      }

      const asset = await prisma.labAsset.create({ data: parsed.data });
      return reply.code(201).send({ asset });
    }
  );

  app.delete(
    "/labs/:id",
    {
      preHandler: [authenticate, requirePermission(Resource.LABS, Action.DELETE)],
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await prisma.labAsset.delete({ where: { id } });
      return reply.send({ ok: true });
    }
  );
}
