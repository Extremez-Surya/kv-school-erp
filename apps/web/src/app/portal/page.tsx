"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Printer,
  Search,
  Shield,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  apiFetch,
  clearSession,
  getSession,
  type StoredSession,
} from "@/lib/api";
import { BulkCsvImporter } from "@/components/BulkCsvImporter";
import { NewCircularModal } from "@/components/NewCircularModal";
import { TimetableView } from "@/components/TimetableView";
import { ExamsView } from "@/components/ExamsView";
import { HomeworkView } from "@/components/HomeworkView";
import { OperationsView } from "@/components/OperationsView";
import { AddStudentModal } from "@/components/AddStudentModal";
import { AddStaffModal } from "@/components/AddStaffModal";
import {
  PrintDocumentModal,
  type PrintableStudent,
} from "@/components/PrintDocumentModal";
import { FamilyPortalView } from "@/components/FamilyPortalView";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { AcademicSetupPanel } from "@/components/AcademicSetupPanel";
import { ExecutiveDashboard } from "@/components/ExecutiveDashboard";

type NavTab =
  | "overview"
  | "students"
  | "staff"
  | "attendance"
  | "timetable"
  | "homework"
  | "exams"
  | "operations"
  | "circulars"
  | "audit";

interface PrincipalOverview {
  session: string | null;
  date?: string;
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

interface CircularItem {
  id: string;
  title: string;
  body: string;
  audience: string;
  status: string;
  createdAt: string;
  _count: { readReceipts: number };
}

interface SectionItem {
  id: string;
  name: string;
  schoolClass: { name: string };
  _count: { enrollments: number };
}

interface AttendanceStudent {
  enrollmentId: string;
  rollNo: number;
  admissionNo: string;
  fullName: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | null;
}

interface StudentDirectoryItem {
  id: string;
  rollNo: number;
  section: { name: string; schoolClass: { name: string } };
  student: {
    admissionNo: string;
    fullName: string;
    house: string | null;
    user: { loginId: string };
    parentLinks: { parent: { fullName: string; phone: string } }[];
  };
}

interface StaffDirectoryItem {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string | null;
  staffCategory: string;
  user: { loginId: string; role: string; isActive: boolean };
}

interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  actor: { loginId: string; role: string } | null;
}

export default function PortalPage() {
  const router = useRouter();
  const [session, setSession] = useState<StoredSession | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [overview, setOverview] = useState<PrincipalOverview | null>(null);
  const [circulars, setCirculars] = useState<CircularItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string>("");
  const [attendanceRows, setAttendanceRows] = useState<AttendanceStudent[]>([]);
  const [students, setStudents] = useState<StudentDirectoryItem[]>([]);
  const [studentQuery, setStudentQuery] = useState("");
  const [staffList, setStaffList] = useState<StaffDirectoryItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [circularModalOpen, setCircularModalOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [addStaffOpen, setAddStaffOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [printMode, setPrintMode] = useState<"REPORT_CARD" | "TC" | null>(null);
  const [printStudent, setPrintStudent] = useState<PrintableStudent | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("kv_erp_theme") === "dark";
    setDarkMode(saved);
    document.documentElement.classList.toggle("dark", saved);
  }, []);

  useEffect(() => {
    if (!statusMsg) return;
    const t = setTimeout(() => setStatusMsg(null), 4000);
    return () => clearTimeout(t);
  }, [statusMsg]);

  function toggleDarkMode() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("kv_erp_theme", next ? "dark" : "light");
  }

  useEffect(() => {
    const s = getSession();
    if (!s) {
      router.replace("/");
      return;
    }
    setSession(s);
    if (s.user.role === "STUDENT" || s.user.role === "PARENT") {
      return;
    }
    void loadPortalData(s.user.role);
  }, [router]);

  async function loadPortalData(role: string) {
    try {
      const [circRes, secRes] = await Promise.all([
        apiFetch<{ circulars: CircularItem[] }>("/circulars"),
        apiFetch<{ sections: SectionItem[] }>("/academics/sections"),
      ]);
      setCirculars(circRes.circulars);
      setSections(secRes.sections);

      if (secRes.sections[0]) {
        const firstId = secRes.sections[0].id;
        setSelectedSectionId((prev) => prev || firstId);
        void loadSectionAttendance(firstId);
      }

      if (
        role === "CEO" ||
        role === "PRINCIPAL" ||
        role === "VICE_PRINCIPAL" ||
        role === "ADMIN"
      ) {
        const [ov, stuRes, staffRes] = await Promise.all([
          apiFetch<PrincipalOverview>("/analytics/principal-overview"),
          apiFetch<{ students: StudentDirectoryItem[] }>("/academics/students"),
          apiFetch<{ staff: StaffDirectoryItem[] }>("/academics/staff"),
        ]);
        setOverview(ov);
        setStudents(stuRes.students);
        setStaffList(staffRes.staff);
      }

      if (role === "CEO" || role === "PRINCIPAL" || role === "VICE_PRINCIPAL") {
        const logs = await apiFetch<{ logs: AuditLogItem[] }>(
          "/audit-logs?limit=25"
        );
        setAuditLogs(logs.logs);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to load data");
    }
  }

  async function searchStudents(query: string) {
    setStudentQuery(query);
    const res = await apiFetch<{ students: StudentDirectoryItem[] }>(
      `/academics/students?q=${encodeURIComponent(query)}`
    );
    setStudents(res.students);
  }

  async function loadSectionAttendance(sectionId: string) {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await apiFetch<{ students: AttendanceStudent[] }>(
        `/attendance/section/${sectionId}?date=${today}`
      );
      setAttendanceRows(
        res.students.map((st) => ({
          ...st,
          status: st.status ?? "PRESENT",
        }))
      );
    } catch {
      setAttendanceRows([]);
    }
  }

  async function submitAttendance() {
    if (!selectedSectionId || attendanceRows.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    await apiFetch("/attendance/mark", {
      method: "POST",
      body: JSON.stringify({
        sectionId: selectedSectionId,
        date: today,
        records: attendanceRows.map((r) => ({
          studentEnrollmentId: r.enrollmentId,
          status: r.status ?? "PRESENT",
        })),
      }),
    });
    setStatusMsg(`Attendance saved for ${attendanceRows.length} students.`);
    if (session) void loadPortalData(session.user.role);
  }

  async function approveCircular(id: string) {
    await apiFetch(`/circulars/${id}/approve`, { method: "POST" });
    setStatusMsg("Circular approved & published.");
    if (session) void loadPortalData(session.user.role);
  }

  async function deleteCircular(id: string) {
    if (!window.confirm("Delete this circular permanently?")) return;
    await apiFetch(`/circulars/${id}`, { method: "DELETE" });
    setStatusMsg("Circular removed.");
    if (session) void loadPortalData(session.user.role);
  }

  async function removeStudent(enrollmentId: string, name: string) {
    if (!window.confirm(`Withdraw ${name} from active roster?`)) return;
    await apiFetch(`/academics/students/${enrollmentId}`, { method: "DELETE" });
    setStatusMsg(`Student ${name} withdrawn from active roster.`);
    if (session) void loadPortalData(session.user.role);
  }

  async function removeStaff(staffId: string, name: string) {
    if (!window.confirm(`Deactivate staff member ${name}?`)) return;
    await apiFetch(`/academics/staff/${staffId}`, { method: "DELETE" });
    setStatusMsg(`Staff ${name} removed from active directory.`);
    if (session) void loadPortalData(session.user.role);
  }

  async function resetUserPassword(loginId: string) {
    if (!window.confirm(`Reset password for ${loginId} to KvDwarka@2026?`)) return;
    await apiFetch(`/academics/users/${encodeURIComponent(loginId)}/reset-password`, {
      method: "POST",
    });
    setStatusMsg(`Password reset for ${loginId} to default (KvDwarka@2026).`);
  }

  function exportStudentsCsv() {
    const header = "Class,Roll,AdmissionNo,Name,House,LoginID,ParentPhone\n";
    const body = students
      .map(
        (s) =>
          `${s.section.schoolClass.name}-${s.section.name},${s.rollNo},${s.student.admissionNo},"${s.student.fullName}",${s.student.house ?? ""},${s.student.user.loginId},${s.student.parentLinks[0]?.parent.phone ?? ""}`
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kv-students-directory.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!session) return null;

  if (session.user.role === "STUDENT" || session.user.role === "PARENT") {
    return (
      <FamilyPortalView
        session={session}
        onLogout={() => {
          clearSession();
          router.replace("/");
        }}
      />
    );
  }

  const isExecutive =
    session.user.role === "CEO" ||
    session.user.role === "PRINCIPAL" ||
    session.user.role === "VICE_PRINCIPAL";
  const isAdmin = session.user.role === "ADMIN";
  const canManageSchool = isExecutive || isAdmin;

  const navItems: { id: NavTab; label: string; icon: React.ReactNode; show: boolean }[] = [
    {
      id: "overview",
      label: canManageSchool ? "Executive Overview" : "Teacher Overview",
      icon: <LayoutDashboard className="w-4 h-4" />,
      show: canManageSchool || session.user.role === "TEACHER",
    },
    {
      id: "students",
      label: "Students & Bulk CSV",
      icon: <GraduationCap className="w-4 h-4" />,
      show: canManageSchool,
    },
    {
      id: "staff",
      label: "Staff Directory",
      icon: <Users className="w-4 h-4" />,
      show: canManageSchool,
    },
    {
      id: "attendance",
      label: "Attendance Register",
      icon: <ClipboardCheck className="w-4 h-4" />,
      show: true,
    },
    {
      id: "timetable",
      label: "Timetable & Substitutions",
      icon: <CalendarClock className="w-4 h-4" />,
      show: true,
    },
    {
      id: "homework",
      label: "Homework & LMS",
      icon: <BookOpen className="w-4 h-4" />,
      show: true,
    },
    {
      id: "exams",
      label: "Exams & CBSE PI",
      icon: <Award className="w-4 h-4" />,
      show: true,
    },
    {
      id: "operations",
      label: "School Operations",
      icon: <Briefcase className="w-4 h-4" />,
      show: true,
    },
    {
      id: "circulars",
      label: "Circulars & Notices",
      icon: <FileText className="w-4 h-4" />,
      show: true,
    },
    {
      id: "audit",
      label: "Audit Logs",
      icon: <Activity className="w-4 h-4" />,
      show: isExecutive,
    },
  ];

  return (
    <div className="min-h-screen flex">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 glass-sidebar text-slate-700 flex flex-col shrink-0 transform transition-transform md:static md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-5 border-b border-slate-200/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center font-extrabold text-sm shadow-md shadow-emerald-500/20">
              KV
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">
                KV Sec 5 Dwarka
              </div>
              <div className="text-[11px] text-slate-500">
                Session 2026–27 ERP
              </div>
            </div>
          </div>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems
            .filter((n) => n.show)
            .map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeTab === item.id
                    ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/25"
                    : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
        </nav>

        <div className="p-4 border-t border-slate-200/60 space-y-3">
          <div className="p-2.5 rounded-xl bg-white/70 border border-white">
            <div className="text-xs font-bold text-slate-900">
              {session.user.displayName}
            </div>
            <div className="text-[11px] text-emerald-700 font-mono font-semibold">
              {session.user.role} • {session.user.loginId}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setChangePwOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-1 text-xs px-2 py-2 rounded-xl bg-white/80 hover:bg-white text-slate-700 border border-slate-200/80 font-medium"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Password
            </button>
            <button
              onClick={() => {
                clearSession();
                router.replace("/");
              }}
              className="flex-1 inline-flex items-center justify-center gap-1 text-xs px-2 py-2 rounded-xl bg-white/80 hover:bg-red-50 text-slate-700 hover:text-red-600 border border-slate-200/80 font-medium"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="glass-header sticky top-0 z-30 px-6 md:px-8 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="text-lg font-bold text-slate-900">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            {canManageSchool && (
              <div className="relative hidden sm:block w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={globalQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setGlobalQuery(val);
                    if (val.trim().length > 0) {
                      setActiveTab("students");
                      void searchStudents(val);
                    }
                  }}
                  placeholder="Quick search student..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white/80 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}
            <button
              type="button"
              onClick={toggleDarkMode}
              title="Toggle Dark / Light Mode"
              className="p-2 rounded-full bg-white/80 border border-slate-200 text-slate-700 hover:bg-white transition"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-500" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            {isExecutive && overview && (overview.pendingCircularApprovals + (overview.pendingLeaveApprovals ?? 0)) > 0 && (
              <button
                onClick={() => setActiveTab("circulars")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold"
              >
                <Bell className="w-3.5 h-3.5" />
                {overview.pendingCircularApprovals + (overview.pendingLeaveApprovals ?? 0)} Pending
              </button>
            )}
            <button
              onClick={() => setCircularModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              New Circular
            </button>
          </div>
        </header>

        <main className="p-8 space-y-6 max-w-6xl">
          {statusMsg && (
            <div className="fixed bottom-5 right-5 z-50 max-w-sm p-3.5 rounded-2xl bg-slate-900 text-white shadow-2xl border border-white/15 text-xs flex items-center gap-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="flex-1">{statusMsg}</span>
              <button
                onClick={() => setStatusMsg(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === "overview" && session.user.role === "TEACHER" && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <KpiCard
                  title="Assigned Sections"
                  value={sections.length}
                  icon={<Users className="w-5 h-5 text-indigo-600" />}
                />
                <KpiCard
                  title="Today's Students"
                  value={attendanceRows.length}
                  icon={<ClipboardCheck className="w-5 h-5 text-emerald-600" />}
                />
                <KpiCard
                  title="School Circulars"
                  value={circulars.length}
                  icon={<FileText className="w-5 h-5 text-amber-600" />}
                />
              </div>

              <div className="glass-card rounded-2xl p-6 space-y-3">
                <h2 className="font-semibold text-slate-900 text-sm">
                  Quick Teacher Actions
                </h2>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => setActiveTab("attendance")}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium"
                  >
                    Mark Today&apos;s Attendance
                  </button>
                  <button
                    onClick={() => setActiveTab("homework")}
                    className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                  >
                    Post Homework / Notes
                  </button>
                  <button
                    onClick={() => setActiveTab("exams")}
                    className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium"
                  >
                    Enter Exam Marks
                  </button>
                  <button
                    onClick={() => setActiveTab("operations")}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-medium"
                  >
                    Apply Leave
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "overview" && overview && (
            <>
              <ExecutiveDashboard
                overview={overview}
                staffList={staffList}
                circulars={circulars}
                isExecutive={isExecutive}
                onApproveCircular={(id) => void approveCircular(id)}
              />

              {canManageSchool && (
                <AcademicSetupPanel
                  sections={sections}
                  onCreated={(msg) => {
                    setStatusMsg(msg);
                    void loadPortalData(session.user.role);
                  }}
                />
              )}
            </>
          )}

          {activeTab === "students" && (
            <div className="space-y-6">
              {canManageSchool && (
                <BulkCsvImporter
                  onImported={(msg) => {
                    setStatusMsg(msg);
                    if (session) void loadPortalData(session.user.role);
                  }}
                />
              )}

              <div className="glass-card rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold text-slate-900">
                    Student Directory ({students.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={exportStudentsCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export CSV
                    </button>
                    {canManageSchool && (
                      <button
                        type="button"
                        onClick={() => setAddStudentOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Add Student
                      </button>
                    )}
                    <div className="relative w-64">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={studentQuery}
                        onChange={(e) => void searchStudents(e.target.value)}
                        placeholder="Search name or adm no..."
                        className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-500">
                        <th className="py-2 pr-4">Class</th>
                        <th className="py-2 pr-4">Roll</th>
                        <th className="py-2 pr-4">Admission No</th>
                        <th className="py-2 pr-4">Student Name</th>
                        <th className="py-2 pr-4">House</th>
                        <th className="py-2 pr-4">Login ID</th>
                        <th className="py-2 pr-4">Parent Contact</th>
                        {canManageSchool && <th className="py-2">Action</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((st) => (
                        <tr key={st.id} className="border-b border-slate-100">
                          <td className="py-2.5 pr-4 font-semibold">
                            {st.section.schoolClass.name}-{st.section.name}
                          </td>
                          <td className="py-2.5 pr-4 font-mono">{st.rollNo}</td>
                          <td className="py-2.5 pr-4 font-mono text-slate-500">
                            {st.student.admissionNo}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-slate-900">
                            {st.student.fullName}
                          </td>
                          <td className="py-2.5 pr-4">
                            {st.student.house ?? "-"}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-indigo-600">
                            {st.student.user.loginId}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600">
                            {st.student.parentLinks[0]
                              ? `${st.student.parentLinks[0].parent.fullName} (${st.student.parentLinks[0].parent.phone})`
                              : "-"}
                          </td>
                          {canManageSchool && (
                            <td className="py-2.5 flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setPrintStudent({
                                    enrollmentId: st.id,
                                    admissionNo: st.student.admissionNo,
                                    fullName: st.student.fullName,
                                    className: `${st.section.schoolClass.name}-${st.section.name}`,
                                    rollNo: st.rollNo,
                                    house: st.student.house,
                                    parentName:
                                      st.student.parentLinks[0]?.parent.fullName ??
                                      "-",
                                  });
                                  setPrintMode("REPORT_CARD");
                                }}
                                className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                              >
                                <Printer className="w-3 h-3" />
                                Report
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPrintStudent({
                                    enrollmentId: st.id,
                                    admissionNo: st.student.admissionNo,
                                    fullName: st.student.fullName,
                                    className: `${st.section.schoolClass.name}-${st.section.name}`,
                                    rollNo: st.rollNo,
                                    house: st.student.house,
                                    parentName:
                                      st.student.parentLinks[0]?.parent.fullName ??
                                      "-",
                                  });
                                  setPrintMode("TC");
                                }}
                                className="inline-flex items-center gap-1 text-slate-700 hover:underline font-medium"
                              >
                                TC
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void removeStudent(st.id, st.student.fullName)
                                }
                                className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
                              >
                                <Trash2 className="w-3 h-3" />
                                Remove
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === "staff" && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">
                  Staff &amp; Faculty Directory ({staffList.length})
                </h2>
                {canManageSchool && (
                  <button
                    type="button"
                    onClick={() => setAddStaffOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add Staff
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-2 pr-4">Emp Code</th>
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Designation</th>
                      <th className="py-2 pr-4">Department</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4">Login ID</th>
                      {canManageSchool && <th className="py-2">Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {staffList.map((m) => (
                      <tr key={m.id} className="border-b border-slate-100">
                        <td className="py-2.5 pr-4 font-mono">
                          {m.employeeCode}
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">
                          {m.fullName}
                        </td>
                        <td className="py-2.5 pr-4">{m.designation}</td>
                        <td className="py-2.5 pr-4 text-slate-500">
                          {m.department ?? "-"}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                            {m.user.role}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-slate-600">
                          {m.user.loginId}
                        </td>
                        {canManageSchool && (
                          <td className="py-2.5 flex items-center gap-3">
                            {m.user.loginId !== session.user.loginId && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void resetUserPassword(m.user.loginId)
                                  }
                                  className="text-indigo-600 hover:underline font-medium"
                                >
                                  Reset PW
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void removeStaff(m.id, m.fullName)
                                  }
                                  className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  Remove
                                </button>
                              </>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "attendance" && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">
                    Daily Class Attendance Register
                  </h2>
                  <p className="text-xs text-slate-500">
                    Fast 1-click attendance marking for today
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedSectionId}
                    onChange={(e) => {
                      setSelectedSectionId(e.target.value);
                      void loadSectionAttendance(e.target.value);
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    {sections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        Class {sec.schoolClass.name}-{sec.name} (
                        {sec._count.enrollments})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setAttendanceRows((prev) =>
                        prev.map((r) => ({ ...r, status: "PRESENT" }))
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium"
                  >
                    Mark All Present
                  </button>
                  <button
                    type="button"
                    onClick={submitAttendance}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium"
                  >
                    Save Attendance
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-2 pr-4">Roll</th>
                      <th className="py-2 pr-4">Admission No</th>
                      <th className="py-2 pr-4">Student Name</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceRows.map((row, idx) => (
                      <tr
                        key={row.enrollmentId}
                        className="border-b border-slate-100"
                      >
                        <td className="py-2.5 pr-4 font-mono">{row.rollNo}</td>
                        <td className="py-2.5 pr-4 text-slate-500">
                          {row.admissionNo}
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">
                          {row.fullName}
                        </td>
                        <td className="py-2.5 flex gap-2">
                          {(["PRESENT", "ABSENT", "LATE"] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => {
                                const copy = [...attendanceRows];
                                copy[idx] = { ...row, status: st };
                                setAttendanceRows(copy);
                              }}
                              className={`px-2.5 py-1 rounded text-xs font-medium border ${
                                row.status === st
                                  ? st === "PRESENT"
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : st === "ABSENT"
                                      ? "bg-red-600 text-white border-red-600"
                                      : "bg-amber-500 text-white border-amber-500"
                                  : "bg-white text-slate-600 border-slate-300"
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "timetable" && (
            <TimetableView
              sections={sections}
              canEdit={canManageSchool}
              onStatus={(msg) => setStatusMsg(msg)}
            />
          )}

          {activeTab === "homework" && (
            <HomeworkView
              sections={sections}
              canManage={session.user.role === "TEACHER" || canManageSchool}
              onStatus={(msg) => setStatusMsg(msg)}
            />
          )}

          {activeTab === "exams" && (
            <ExamsView
              sections={sections}
              isExecutive={isExecutive}
              canEnterMarks={session.user.role === "TEACHER" || canManageSchool}
              onStatus={(msg) => setStatusMsg(msg)}
            />
          )}

          {activeTab === "operations" && (
            <OperationsView
              role={session.user.role}
              onStatus={(msg) => setStatusMsg(msg)}
            />
          )}

          {activeTab === "circulars" && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">
                  All School Circulars ({circulars.length})
                </h2>
                <button
                  onClick={() => setCircularModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create Circular
                </button>
              </div>
              <div className="space-y-3">
                {circulars.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-lg border border-slate-200 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="font-medium text-sm text-slate-900">
                        {c.title}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{c.body}</p>
                      <div className="text-[11px] text-slate-400 mt-2">
                        Audience: {c.audience} • Status: {c.status} • Read
                        Receipts: {c._count.readReceipts}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isExecutive && c.status === "PENDING_APPROVAL" && (
                        <button
                          onClick={() => approveCircular(c.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Publish
                        </button>
                      )}
                      {canManageSchool && (
                        <button
                          onClick={() => void deleteCircular(c.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === "audit" && isExecutive && (
            <div className="glass-card rounded-2xl p-6 space-y-4">
              <h2 className="font-semibold text-slate-900">
                Immutable Security Audit Trail
              </h2>
              <div className="space-y-2">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between"
                  >
                    <div>
                      <span className="font-semibold text-slate-800">
                        {log.action}
                      </span>{" "}
                      <span className="text-slate-500">
                        ({log.entityType}: {log.entityId})
                      </span>
                      <div className="text-slate-400 mt-0.5">
                        Actor: {log.actor?.loginId ?? "System"} (
                        {log.actor?.role ?? "-"})
                      </div>
                    </div>
                    <span className="text-slate-400 font-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      <NewCircularModal
        open={circularModalOpen}
        isPrincipal={
          session.user.role === "PRINCIPAL" || session.user.role === "CEO"
        }
        onClose={() => setCircularModalOpen(false)}
        onCreated={(msg) => {
          setStatusMsg(msg);
          void loadPortalData(session.user.role);
        }}
      />

      <AddStudentModal
        open={addStudentOpen}
        onClose={() => setAddStudentOpen(false)}
        onAdded={(msg) => {
          setStatusMsg(msg);
          void loadPortalData(session.user.role);
        }}
      />

      <AddStaffModal
        open={addStaffOpen}
        onClose={() => setAddStaffOpen(false)}
        onAdded={(msg) => {
          setStatusMsg(msg);
          void loadPortalData(session.user.role);
        }}
      />

      <PrintDocumentModal
        mode={printMode}
        student={printStudent}
        onClose={() => setPrintMode(null)}
      />

      <ChangePasswordModal
        open={changePwOpen}
        onClose={() => setChangePwOpen(false)}
        onChanged={(msg) => setStatusMsg(msg)}
      />
    </div>
  );
}

function KpiCard({
  title,
  value,
  subtitle,
  icon,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="glass-card rounded-2xl p-5 flex items-start justify-between transition hover:-translate-y-0.5">
      <div>
        <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
          {title}
        </div>
        <div className="text-2xl font-bold text-slate-900 mt-1">{value}</div>
        {subtitle && (
          <div className="text-xs text-slate-500 mt-1">{subtitle}</div>
        )}
      </div>
      <div className="p-2.5 rounded-xl bg-white/80 border border-white shadow-xs">
        {icon}
      </div>
    </div>
  );
}
