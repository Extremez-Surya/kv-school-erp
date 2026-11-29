import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { env } from "./lib/env.js";
import { prisma } from "./lib/prisma.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { auditRoutes } from "./modules/audit/audit.routes.js";
import { academicsRoutes } from "./modules/academics/academics.routes.js";
import { attendanceRoutes } from "./modules/attendance/attendance.routes.js";
import { analyticsRoutes } from "./modules/analytics/analytics.routes.js";
import { circularsRoutes } from "./modules/circulars/circulars.routes.js";
import { timetableRoutes } from "./modules/timetable/timetable.routes.js";
import { examsRoutes } from "./modules/exams/exams.routes.js";
import { homeworkRoutes } from "./modules/homework/homework.routes.js";
import { operationsRoutes } from "./modules/operations/operations.routes.js";

async function buildServer() {
  const app = Fastify({ logger: true });

  await app.register(cors, {
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 120,
    timeWindow: "1 minute",
  });

  app.get("/health", async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { status: "ok", service: "kv-school-erp-api" };
  });

  await app.register(authRoutes, { prefix: "/api/v1/auth" });
  await app.register(auditRoutes, { prefix: "/api/v1/audit-logs" });
  await app.register(academicsRoutes, { prefix: "/api/v1/academics" });
  await app.register(attendanceRoutes, { prefix: "/api/v1/attendance" });
  await app.register(analyticsRoutes, { prefix: "/api/v1/analytics" });
  await app.register(circularsRoutes, { prefix: "/api/v1/circulars" });
  await app.register(timetableRoutes, { prefix: "/api/v1/timetable" });
  await app.register(examsRoutes, { prefix: "/api/v1/exams" });
  await app.register(homeworkRoutes, { prefix: "/api/v1/homework" });
  await app.register(operationsRoutes, { prefix: "/api/v1/operations" });

  return app;
}

const server = await buildServer();

try {
  await server.listen({ port: env.API_PORT, host: env.API_HOST });
} catch (err) {
  server.log.error(err);
  process.exit(1);
}
