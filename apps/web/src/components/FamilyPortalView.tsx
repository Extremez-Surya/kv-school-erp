"use client";

import { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CalendarClock,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Printer,
} from "lucide-react";
import { apiFetch, type StoredSession } from "@/lib/api";
import {
  PrintDocumentModal,
  type PrintableStudent,
} from "@/components/PrintDocumentModal";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";

type FamilyTab =
  | "overview"
  | "attendance"
  | "timetable"
  | "homework"
  | "results"
  | "circulars";

interface ChildAttendance {
  id: string;
  fullName: string;
  admissionNo: string;
  house?: string | null;
  enrollments: {
    id: string;
    sectionId: string;
    rollNo: number;
    section?: { name: string; schoolClass: { name: string } };
    attendanceRecords: { date: string; status: string; remarks?: string | null }[];
  }[];
}

interface PublishedResult {
  id: string;
  student: { fullName: string; admissionNo: string };
  section: { name: string; schoolClass: { name: string } };
  examMarks: {
    id: string;
    obtainedMarks: number;
    maxMarks: number;
    grade: string;
    exam: { name: string };
    subject: { name: string };
  }[];
}

interface MaterialItem {
  id: string;
  type: string;
  title: string;
  description: string;
  dueDate: string | null;
  subject: { name: string };
  section: { id: string; name: string; schoolClass: { name: string } };
}

interface CircularItem {
  id: string;
  title: string;
  body: string;
  audience: string;
}

interface SlotItem {
  id: string;
  dayOfWeek: number;
  periodNo: number;
  subject: { name: string };
  teacher: { fullName: string };
}

const DAYS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
];

export function FamilyPortalView({
  session,
  onLogout,
}: {
  session: StoredSession;
  onLogout: () => void;
}) {
  const [activeTab, setActiveTab] = useState<FamilyTab>("overview");
  const [children, setChildren] = useState<ChildAttendance[]>([]);
  const [selectedChildIdx, setSelectedChildIdx] = useState(0);
  const [results, setResults] = useState<PublishedResult[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [circulars, setCirculars] = useState<CircularItem[]>([]);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [printStudent, setPrintStudent] = useState<PrintableStudent | null>(null);
  const [changePwOpen, setChangePwOpen] = useState(false);

  // Parent leave application
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    void loadAll();
  }, []);

  const activeChild = children[selectedChildIdx];
  const activeEnrollment = activeChild?.enrollments[0];

  useEffect(() => {
    if (activeEnrollment?.sectionId) {
      void apiFetch<{ slots: SlotItem[] }>(
        `/timetable/section/${activeEnrollment.sectionId}`
      )
        .then((res) => setSlots(res.slots))
        .catch(() => setSlots([]));
    }
  }, [activeEnrollment?.sectionId]);

  async function loadAll() {
    const [att, res, hw, circ] = await Promise.all([
      apiFetch<{ children: ChildAttendance[] }>("/attendance/my"),
      apiFetch<{ results: PublishedResult[] }>("/exams/my-results"),
      apiFetch<{ materials: MaterialItem[] }>("/homework"),
      apiFetch<{ circulars: CircularItem[] }>("/circulars"),
    ]);
    setChildren(att.children);
    setResults(res.results);
    setMaterials(hw.materials);
    setCirculars(circ.circulars);
  }

  async function ackCircular(id: string) {
    await apiFetch(`/circulars/${id}/read`, { method: "POST" });
    setStatusMsg("Circular read receipt recorded!");
  }

  async function applyLeave(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/operations/leaves", {
      method: "POST",
      body: JSON.stringify({ fromDate, toDate, reason }),
    });
    setReason("");
    setStatusMsg("Leave application sent to Class Teacher / Principal!");
  }

  const recs = activeEnrollment?.attendanceRecords ?? [];
  const presentCount = recs.filter((r) => r.status !== "ABSENT").length;
  const attPct =
    recs.length > 0 ? Math.round((presentCount / recs.length) * 100) : 100;

  const activeResults = results.find((r) => r.id === activeEnrollment?.id);
  const filteredMaterials = activeEnrollment?.sectionId
    ? materials.filter((m) => m.section.id === activeEnrollment.sectionId)
    : materials;

  const navItems: { id: FamilyTab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: "attendance", label: "My Attendance", icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: "timetable", label: "Class Timetable", icon: <CalendarClock className="w-4 h-4" /> },
    { id: "homework", label: "Homework & Notes", icon: <BookOpen className="w-4 h-4" /> },
    { id: "results", label: "Results & Report Card", icon: <Award className="w-4 h-4" /> },
    { id: "circulars", label: "Circulars & Leave", icon: <FileText className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 glass-sidebar text-slate-300 flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
            KV
          </div>
          <div>
            <div className="text-sm font-semibold text-white">KV Sec 5 Dwarka</div>
            <div className="text-[11px] text-slate-400">
              {session.user.role} Portal
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                activeTab === item.id
                  ? "bg-indigo-600 text-white"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div>
            <div className="text-xs font-semibold text-white">
              {session.user.displayName}
            </div>
            <div className="text-[11px] text-indigo-400 font-mono">
              {session.user.loginId}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setChangePwOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-1 text-xs px-2 py-2 rounded-lg bg-slate-900 text-slate-200 border border-slate-800"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Password
            </button>
            <button
              onClick={onLogout}
              className="flex-1 inline-flex items-center justify-center gap-1 text-xs px-2 py-2 rounded-lg bg-slate-900 text-slate-200 border border-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="glass-header sticky top-0 z-30 px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-bold text-slate-900">
            {navItems.find((n) => n.id === activeTab)?.label}
          </h1>
          {children.length > 1 && (
            <select
              value={selectedChildIdx}
              onChange={(e) => setSelectedChildIdx(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-medium"
            >
              {children.map((c, i) => (
                <option key={c.id} value={i}>
                  Child: {c.fullName}
                </option>
              ))}
            </select>
          )}
        </header>

        <main className="p-8 space-y-6 max-w-5xl">
          {statusMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex justify-between">
              <span>{statusMsg}</span>
              <button onClick={() => setStatusMsg(null)} className="underline">
                Dismiss
              </button>
            </div>
          )}

          {activeTab === "overview" && activeChild && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="glass-card rounded-2xl p-5">
                  <div className="text-xs text-slate-500 uppercase font-medium">
                    Student Profile
                  </div>
                  <div className="text-lg font-bold text-slate-900 mt-1">
                    {activeChild.fullName}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {activeEnrollment?.section
                      ? `Class ${activeEnrollment.section.schoolClass.name}-${activeEnrollment.section.name} • Roll ${activeEnrollment.rollNo}`
                      : activeChild.admissionNo}
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <div className="text-xs text-slate-500 uppercase font-medium">
                    Attendance %
                  </div>
                  <div className="text-2xl font-bold text-emerald-600 mt-1">
                    {attPct}%
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {presentCount}/{recs.length || 0} days marked
                  </div>
                </div>
                <div className="glass-card rounded-2xl p-5">
                  <div className="text-xs text-slate-500 uppercase font-medium">
                    Homework &amp; Circulars
                  </div>
                  <div className="text-2xl font-bold text-indigo-600 mt-1">
                    {filteredMaterials.length} / {circulars.length}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Active study items &amp; notices
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "attendance" && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-semibold text-sm text-slate-900">
                Recent Attendance History ({attPct}% Present)
              </h2>
              {recs.length === 0 ? (
                <p className="text-xs text-slate-500">No attendance records yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recs.map((r, i) => (
                      <tr key={i} className="border-b border-slate-100">
                        <td className="py-2.5 pr-4 font-mono">
                          {new Date(r.date).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              r.status === "PRESENT"
                                ? "bg-emerald-50 text-emerald-700"
                                : r.status === "ABSENT"
                                  ? "bg-red-50 text-red-700"
                                  : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-500">
                          {r.remarks ?? "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "timetable" && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-semibold text-sm text-slate-900">
                Weekly Class Timetable
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 text-left">Day</th>
                      {[1, 2, 3, 4, 5, 6].map((p) => (
                        <th key={p} className="py-2 px-2 text-left">
                          Period {p}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS.map((day) => (
                      <tr key={day.id} className="border-b border-slate-100">
                        <td className="py-3 pr-3 font-semibold">{day.label}</td>
                        {[1, 2, 3, 4, 5, 6].map((p) => {
                          const slot = slots.find(
                            (s) => s.dayOfWeek === day.id && s.periodNo === p
                          );
                          return (
                            <td key={p} className="py-2 px-2">
                              {slot ? (
                                <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-100">
                                  <div className="font-semibold text-indigo-950">
                                    {slot.subject.name}
                                  </div>
                                  <div className="text-[10px] text-slate-600">
                                    {slot.teacher.fullName}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "homework" && (
            <div className="glass-card rounded-2xl p-6 space-y-3">
              <h2 className="font-semibold text-sm text-slate-900">
                Homework &amp; Study Materials
              </h2>
              {filteredMaterials.length === 0 ? (
                <p className="text-xs text-slate-500">No homework posted yet.</p>
              ) : (
                filteredMaterials.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-lg border border-slate-200 text-xs space-y-1"
                  >
                    <div className="font-semibold text-slate-900">
                      [{m.type}] {m.title} — {m.subject.name}
                    </div>
                    <p className="text-slate-600">{m.description}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "results" && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm text-slate-900">
                  Published Exam Results
                </h2>
                {activeChild && activeEnrollment && (
                  <button
                    onClick={() =>
                      setPrintStudent({
                        enrollmentId: activeEnrollment.id,
                        admissionNo: activeChild.admissionNo,
                        fullName: activeChild.fullName,
                        className: activeEnrollment.section
                          ? `${activeEnrollment.section.schoolClass.name}-${activeEnrollment.section.name}`
                          : "-",
                        rollNo: activeEnrollment.rollNo,
                        house: activeChild.house ?? null,
                        parentName: session.user.displayName,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Report Card
                  </button>
                )}
              </div>

              {!activeResults || activeResults.examMarks.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No published exam results yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeResults.examMarks.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex justify-between"
                    >
                      <span>
                        <strong>{m.exam.name}</strong> • {m.subject.name}
                      </span>
                      <span className="font-bold text-indigo-700">
                        {m.obtainedMarks}/{m.maxMarks} ({m.grade})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "circulars" && (
            <div className="space-y-6">
              {session.user.role === "PARENT" && (
                <form
                  onSubmit={applyLeave}
                  className="glass-card rounded-2xl p-5 space-y-3"
                >
                  <h3 className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                    <CalendarOff className="w-4 h-4 text-indigo-600" />
                    Submit Leave Application for Child
                  </h3>
                  <div className="grid sm:grid-cols-4 gap-3 text-xs">
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300"
                      required
                    />
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300"
                      required
                    />
                    <input
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Reason for absence"
                      className="px-3 py-2 rounded-lg border border-slate-300"
                      required
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium"
                    >
                      Submit Leave
                    </button>
                  </div>
                </form>
              )}

              <div className="glass-card rounded-2xl p-6 space-y-3">
                <h2 className="font-semibold text-sm text-slate-900">
                  Official School Circulars
                </h2>
                {circulars.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-lg border border-slate-200 text-xs flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">
                        {c.title}
                      </div>
                      <div className="text-slate-600 mt-1">{c.body}</div>
                    </div>
                    <button
                      onClick={() => void ackCircular(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 font-medium shrink-0"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      Mark Read
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      <PrintDocumentModal
        mode={printStudent ? "REPORT_CARD" : null}
        student={printStudent}
        onClose={() => setPrintStudent(null)}
      />

      <ChangePasswordModal
        open={changePwOpen}
        onClose={() => setChangePwOpen(false)}
        onChanged={(msg) => setStatusMsg(msg)}
      />
    </div>
  );
}
