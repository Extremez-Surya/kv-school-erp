import type { FastifyInstance } from "fastify";
import { Action, Resource } from "@kv/shared";
import { prisma } from "../../lib/prisma.js";
import { authenticate, requirePermission } from "../../middleware/auth.js";

export async function analyticsRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/principal-overview",
    {
      preHandler: [
        authenticate,
        requirePermission(Resource.ANALYTICS, Action.READ),
      ],
    },
    async (_request, reply) => {
      const session = await prisma.academicSession.findFirst({
        where: { isActive: true },
      });

      if (!session) {
        return reply.send({
          session: null,
          totalStudents: 0,
          totalStaff: 0,
          attendanceToday: { present: 0, absent: 0, late: 0, percentage: 0 },
          pendingCircularApprovals: 0,
          sectionsCount: 0,
        });
      }

      const todayStr = new Date().toISOString().slice(0, 10);
      const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

      const [
        totalStudents,
        totalStaff,
        sectionsCount,
        pendingCircularApprovals,
        pendingLeaveApprovals,
        attendanceGrouped,
        sections,
      ] = await Promise.all([
        prisma.studentEnrollment.count({
          where: { sessionId: session.id, status: "ACTIVE" },
        }),
        prisma.staffProfile.count({ where: { user: { isActive: true } } }),
        prisma.section.count({ where: { sessionId: session.id } }),
        prisma.circular.count({
          where: { sessionId: session.id, status: "PENDING_APPROVAL" },
        }),
        prisma.leaveRequest.count({ where: { status: "PENDING" } }),
        prisma.attendanceRecord.groupBy({
          by: ["status"],
          where: { sessionId: session.id, date: todayDate },
          _count: { _all: true },
        }),
        prisma.section.findMany({
          where: { sessionId: session.id },
          include: {
            schoolClass: true,
            classTeacher: { select: { fullName: true } },
            enrollments: {
              where: { status: "ACTIVE" },
              select: {
                id: true,
                attendanceRecords: {
                  where: { date: todayDate },
                  select: { status: true },
                  take: 1,
                },
              },
            },
          },
          orderBy: [{ schoolClass: { sortOrder: "asc" } }, { name: "asc" }],
        }),
      ]);

      const sectionBreakdown = sections.map((sec) => {
        const total = sec.enrollments.length;
        let present = 0;
        let marked = 0;
        for (const e of sec.enrollments) {
          const st = e.attendanceRecords[0]?.status;
          if (st) {
            marked++;
            if (st !== "ABSENT") present++;
          }
        }
        return {
          id: sec.id,
          label: `Class ${sec.schoolClass.name}-${sec.name}`,
          classTeacher: sec.classTeacher?.fullName ?? "Unassigned",
          totalStudents: total,
          marked,
          present,
          percentage: marked > 0 ? Math.round((present / marked) * 100) : 0,
        };
      });

      const counts = { PRESENT: 0, ABSENT: 0, LATE: 0, HALF_DAY: 0 };
      for (const row of attendanceGrouped) {
        counts[row.status] = row._count._all;
      }

      const markedTotal =
        counts.PRESENT + counts.ABSENT + counts.LATE + counts.HALF_DAY;
      const effectivePresent = counts.PRESENT + counts.LATE + counts.HALF_DAY;
      const percentage =
        markedTotal > 0 ? Math.round((effectivePresent / markedTotal) * 1000) / 10 : 0;

      return reply.send({
        session: session.name,
        date: todayStr,
        totalStudents,
        totalStaff,
        sectionsCount,
        pendingCircularApprovals,
        pendingLeaveApprovals,
        sectionBreakdown,
        attendanceToday: {
          present: counts.PRESENT,
          absent: counts.ABSENT,
          late: counts.LATE,
          markedTotal,
          percentage,
        },
      });
    }
  );
}
