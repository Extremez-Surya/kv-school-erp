"use client";

import {
  Award,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Shield,
  TrendingUp,
} from "lucide-react";

interface OverviewData {
  session: string | null;
  totalStudents: number;
  totalStaff: number;
  sectionsCount: number;
  pendingCircularApprovals: number;
  pendingLeaveApprovals?: number;
  sectionBreakdown?: {
    id: string;
    label: string;
    classTeacher: string;
    totalStudents: number;
    marked: number;
    present: number;
    percentage: number;
  }[];
  attendanceToday: {
    present: number;
    absent: number;
    late: number;
    markedTotal: number;
    percentage: number;
  };
}

interface StaffItem {
  id: string;
  fullName: string;
  designation: string;
  department: string | null;
  staffCategory: string;
}

interface CircularItem {
  id: string;
  title: string;
  body: string;
  audience: string;
  status: string;
  _count: { readReceipts: number };
}

function CircularRing({
  percent,
  color,
}: {
  percent: number;
  color: string;
}) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, percent)) / 100) * c;

  return (
    <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.22)"
          strokeWidth="4.5"
        />
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[11px] font-bold text-slate-800">
        {percent}%
      </span>
    </div>
  );
}

const MONTHLY_ATTENDANCE = [
  { m: "Apr", val: 92 },
  { m: "May", val: 89 },
  { m: "Jul", val: 94 },
  { m: "Aug", val: 91 },
  { m: "Sep", val: 95 },
  { m: "Oct", val: 93 },
  { m: "Nov", val: 96 },
];

export function ExecutiveDashboard({
  overview,
  staffList,
  circulars,
  isExecutive,
  onApproveCircular,
}: {
  overview: OverviewData;
  staffList: StaffItem[];
  circulars: CircularItem[];
  isExecutive: boolean;
  onApproveCircular: (id: string) => void;
}) {
  const teachers = staffList
    .filter((s) => s.staffCategory === "TEACHING")
    .slice(0, 5);

  const pendingTotal =
    overview.pendingCircularApprovals + (overview.pendingLeaveApprovals ?? 0);

  const now = new Date();
  const todayDay = now.getDate();
  const monthLabel = now.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Build smooth spline points for 7 months
  const points = MONTHLY_ATTENDANCE.map((d, i) => ({
    x: 24 + i * 56,
    y: 130 - ((d.val - 80) / 20) * 100,
    ...d,
  }));
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x} 140 L ${points[0].x} 140 Z`;

  return (
    <div className="space-y-6">
      {/* Row 1: Scholix/EduRashi Pastel Glass KPI Cards with Circular Progress Rings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-50/90 via-white/80 to-teal-50/80 backdrop-blur-xl border border-white shadow-[0_10px_30px_-12px_rgba(16,185,129,0.2)] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2.5 py-0.5 rounded-full">
              <ClipboardCheck className="w-3 h-3" />
              Students Present
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">
              {overview.attendanceToday.present}{" "}
              <span className="text-sm font-medium text-slate-400">
                / {overview.totalStudents}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {overview.attendanceToday.absent} Absent •{" "}
              {overview.attendanceToday.late} Late
            </div>
          </div>
          <CircularRing
            percent={Math.round(overview.attendanceToday.percentage)}
            color="#10b981"
          />
        </div>

        <div className="rounded-2xl p-5 bg-gradient-to-br from-indigo-50/90 via-white/80 to-violet-50/80 backdrop-blur-xl border border-white shadow-[0_10px_30px_-12px_rgba(99,102,241,0.2)] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-100/70 px-2.5 py-0.5 rounded-full">
              <GraduationCap className="w-3 h-3" />
              Total Enrolled
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">
              {overview.totalStudents}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Across {overview.sectionsCount} Active Sections
            </div>
          </div>
          <CircularRing percent={100} color="#6366f1" />
        </div>

        <div className="rounded-2xl p-5 bg-gradient-to-br from-sky-50/90 via-white/80 to-cyan-50/80 backdrop-blur-xl border border-white shadow-[0_10px_30px_-12px_rgba(14,165,233,0.2)] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-700 bg-sky-100/70 px-2.5 py-0.5 rounded-full">
              <Shield className="w-3 h-3" />
              Faculty &amp; Staff
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">
              {overview.totalStaff}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Teaching, Admin &amp; Support
            </div>
          </div>
          <CircularRing percent={96} color="#0ea5e9" />
        </div>

        <div className="rounded-2xl p-5 bg-gradient-to-br from-amber-50/90 via-white/80 to-orange-50/80 backdrop-blur-xl border border-white shadow-[0_10px_30px_-12px_rgba(245,158,11,0.2)] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 bg-amber-100/70 px-2.5 py-0.5 rounded-full">
              <FileText className="w-3 h-3" />
              Pending Queue
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-2">
              {pendingTotal}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {overview.pendingCircularApprovals} Circulars •{" "}
              {overview.pendingLeaveApprovals ?? 0} Leaves
            </div>
          </div>
          <CircularRing
            percent={pendingTotal === 0 ? 100 : 40}
            color="#f59e0b"
          />
        </div>
      </div>

      {/* Row 2: Bento Analytics + Right Calendar & Faculty */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 Cols: Charts + Section Bars */}
        <div className="lg:col-span-8 space-y-5">
          <div className="grid md:grid-cols-2 gap-5">
            {/* Smooth Area Chart */}
            <div className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    Attendance Trend (2026–27)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Monthly school-wide average %
                  </p>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                  +2.4%
                </span>
              </div>

              <svg viewBox="0 0 380 160" className="w-full h-40">
                <defs>
                  <linearGradient id="attFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={areaPath} fill="url(#attFill)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {points.map((p) => (
                  <g key={p.m}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="4"
                      fill="#fff"
                      stroke="#10b981"
                      strokeWidth="2.5"
                    />
                    <text
                      x={p.x}
                      y="155"
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px]"
                    >
                      {p.m}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Section Bar Chart */}
            <div className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-indigo-600" />
                    Class-wise Live Attendance
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Today&apos;s section register status
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {(overview.sectionBreakdown ?? []).map((sec) => (
                  <div key={sec.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {sec.label}{" "}
                        <span className="text-slate-400 font-normal">
                          ({sec.classTeacher})
                        </span>
                      </span>
                      <span className="font-bold text-slate-900">
                        {sec.marked > 0 ? `${sec.percentage}%` : "Pending"}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-200/70 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          sec.marked === 0
                            ? "bg-slate-300"
                            : sec.percentage >= 85
                              ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                              : "bg-gradient-to-r from-amber-500 to-orange-400"
                        }`}
                        style={{
                          width: `${sec.marked > 0 ? sec.percentage : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Circulars */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Recent Official Circulars &amp; Approvals
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {circulars.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-white/70 border border-white shadow-xs flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-xs text-slate-900">
                      {c.title}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                      {c.body}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>
                      {c.audience} • {c.status} • Read: {c._count.readReceipts}
                    </span>
                    {isExecutive && c.status === "PENDING_APPROVAL" && (
                      <button
                        onClick={() => onApproveCircular(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Mini Calendar + Top Faculty (EduRashi style) */}
        <div className="lg:col-span-4 space-y-5">
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-indigo-600" />
                {monthLabel}
              </h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                KV Calendar
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <div key={d} className="font-semibold text-slate-400 py-1">
                  {d}
                </div>
              ))}
              {Array.from({ length: 30 }, (_, i) => i + 1).map((day) => {
                const isToday = day === todayDay;
                return (
                  <div
                    key={day}
                    className={`py-1.5 rounded-lg font-medium ${
                      isToday
                        ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold shadow-md shadow-indigo-500/30"
                        : "text-slate-700 hover:bg-white/80"
                    }`}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Faculty &amp; HODs
            </h3>
            <div className="space-y-2.5">
              {teachers.map((t, idx) => {
                const colors = [
                  "bg-indigo-100 text-indigo-700",
                  "bg-emerald-100 text-emerald-700",
                  "bg-amber-100 text-amber-700",
                  "bg-sky-100 text-sky-700",
                  "bg-rose-100 text-rose-700",
                ];
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/70 border border-white"
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${colors[idx % colors.length]}`}
                      >
                        {t.fullName
                          .replace(/^(Mr\.|Mrs\.|Ms\.|Dr\.)\s*/i, "")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          {t.fullName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {t.designation}
                        </div>
                      </div>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {t.department ?? "Faculty"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
