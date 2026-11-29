import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  mobileApiFetch,
  queueOfflineAttendance,
  syncOfflineAttendance,
  type MobileSession,
} from "../lib/api";

type TeacherTab = "attendance" | "timetable" | "homework" | "marks" | "more";

interface SectionItem {
  id: string;
  name: string;
  schoolClass: { name: string };
}

interface StudentRow {
  enrollmentId: string;
  rollNo: number;
  fullName: string;
  status: "PRESENT" | "ABSENT" | "LATE";
}

interface SlotItem {
  id: string;
  dayOfWeek: number;
  periodNo: number;
  subject: { name: string };
  teacher: { fullName: string };
}

interface SubjectItem {
  id: string;
  name: string;
}

interface MaterialItem {
  id: string;
  type: string;
  title: string;
  description: string;
  subject: { name: string };
  section: { name: string; schoolClass: { name: string } };
}

interface ExamItem {
  id: string;
  name: string;
  maxMarks: number;
}

interface MarkRow {
  enrollmentId: string;
  rollNo: number;
  fullName: string;
  obtainedMarks: string;
  maxMarks: number;
}

interface LeaveItem {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
}

interface CircularItem {
  id: string;
  title: string;
  body: string;
}

const DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function previewGrade(val: string, max: number): string {
  const num = Number(val);
  if (!val || Number.isNaN(num)) return "-";
  const pct = (num / max) * 100;
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

export function TeacherScreen({
  session,
  onLogout,
}: {
  session: MobileSession;
  onLogout: () => void;
}) {
  const [tab, setTab] = useState<TeacherTab>("attendance");
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectId, setSubjectId] = useState<string>("");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [examId, setExamId] = useState<string>("");
  const [markRows, setMarkRows] = useState<MarkRow[]>([]);
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [circulars, setCirculars] = useState<CircularItem[]>([]);
  const [info, setInfo] = useState<string | null>(null);

  // Homework form
  const [hwTitle, setHwTitle] = useState("");
  const [hwDesc, setHwDesc] = useState("");

  // Leave form
  const [leaveFrom, setLeaveFrom] = useState("2026-12-01");
  const [leaveTo, setLeaveTo] = useState("2026-12-02");
  const [leaveReason, setLeaveReason] = useState("");

  useEffect(() => {
    void initTeacher();
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadStudents(selectedId);
      void loadTimetable(selectedId);
    }
  }, [selectedId]);

  useEffect(() => {
    if (examId && selectedId && subjectId) {
      void loadMarks();
    }
  }, [examId, selectedId, subjectId]);

  async function initTeacher() {
    try {
      const synced = await syncOfflineAttendance();
      if (synced > 0) {
        setInfo(`Synced ${synced} offline attendance batch(es).`);
      }
      const [secRes, metaRes, hwRes, exRes, lvRes, circRes] = await Promise.all([
        mobileApiFetch<{ sections: SectionItem[] }>("/academics/sections"),
        mobileApiFetch<{ subjects: SubjectItem[] }>("/timetable/meta"),
        mobileApiFetch<{ materials: MaterialItem[] }>("/homework"),
        mobileApiFetch<{ exams: ExamItem[] }>("/exams"),
        mobileApiFetch<{ leaves: LeaveItem[] }>("/operations/leaves"),
        mobileApiFetch<{ circulars: CircularItem[] }>("/circulars"),
      ]);
      setSections(secRes.sections);
      if (secRes.sections[0]) setSelectedId(secRes.sections[0].id);
      setSubjects(metaRes.subjects);
      if (metaRes.subjects[0]) setSubjectId(metaRes.subjects[0].id);
      setMaterials(hwRes.materials);
      setExams(exRes.exams);
      if (exRes.exams[0]) setExamId(exRes.exams[0].id);
      setLeaves(lvRes.leaves);
      setCirculars(circRes.circulars);
    } catch (err) {
      setInfo(err instanceof Error ? err.message : "Could not load data");
    }
  }

  async function loadStudents(sectionId: string) {
    const today = new Date().toISOString().slice(0, 10);
    const res = await mobileApiFetch<{
      students: {
        enrollmentId: string;
        rollNo: number;
        fullName: string;
        status: "PRESENT" | "ABSENT" | "LATE" | null;
      }[];
    }>(`/attendance/section/${sectionId}?date=${today}`);
    setStudents(
      res.students.map((s) => ({
        enrollmentId: s.enrollmentId,
        rollNo: s.rollNo,
        fullName: s.fullName,
        status: s.status ?? "PRESENT",
      }))
    );
  }

  async function loadTimetable(sectionId: string) {
    const res = await mobileApiFetch<{ slots: SlotItem[] }>(
      `/timetable/section/${sectionId}`
    );
    setSlots(res.slots);
  }

  async function loadMarks() {
    const res = await mobileApiFetch<{
      rows: {
        enrollmentId: string;
        rollNo: number;
        fullName: string;
        obtainedMarks: number | null;
        maxMarks: number;
      }[];
    }>(`/exams/${examId}/marks?sectionId=${selectedId}&subjectId=${subjectId}`);
    setMarkRows(
      res.rows.map((r) => ({
        enrollmentId: r.enrollmentId,
        rollNo: r.rollNo,
        fullName: r.fullName,
        obtainedMarks: r.obtainedMarks !== null ? String(r.obtainedMarks) : "",
        maxMarks: r.maxMarks,
      }))
    );
  }

  async function submitAttendance() {
    if (!selectedId || students.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const payload = {
      sectionId: selectedId,
      date: today,
      records: students.map((s) => ({
        studentEnrollmentId: s.enrollmentId,
        status: s.status,
      })),
    };

    try {
      await mobileApiFetch("/attendance/mark", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      Alert.alert("Saved", `Marked attendance for ${students.length} students.`);
    } catch {
      await queueOfflineAttendance({
        ...payload,
        queuedAt: new Date().toISOString(),
      });
      Alert.alert(
        "Saved Offline",
        "No network — attendance queued locally and will auto-sync."
      );
    }
  }

  async function postHomework() {
    if (!selectedId || !subjectId || !hwTitle.trim() || !hwDesc.trim()) return;
    await mobileApiFetch("/homework", {
      method: "POST",
      body: JSON.stringify({
        sectionId: selectedId,
        subjectId,
        type: "HOMEWORK",
        title: hwTitle.trim(),
        description: hwDesc.trim(),
      }),
    });
    setHwTitle("");
    setHwDesc("");
    Alert.alert("Posted", "Homework published to students & parents!");
    const res = await mobileApiFetch<{ materials: MaterialItem[] }>("/homework");
    setMaterials(res.materials);
  }

  async function deleteHomework(id: string) {
    await mobileApiFetch(`/homework/${id}`, { method: "DELETE" });
    setMaterials((prev) => prev.filter((m) => m.id !== id));
  }

  async function saveMarks() {
    const entries = markRows
      .filter((r) => r.obtainedMarks !== "")
      .map((r) => ({
        studentEnrollmentId: r.enrollmentId,
        obtainedMarks: Number(r.obtainedMarks),
      }));
    if (entries.length === 0) return;
    await mobileApiFetch(`/exams/${examId}/marks`, {
      method: "POST",
      body: JSON.stringify({ sectionId: selectedId, subjectId, entries }),
    });
    Alert.alert("Saved", `Saved marks for ${entries.length} students.`);
  }

  async function applyLeave() {
    if (!leaveReason.trim()) return;
    await mobileApiFetch("/operations/leaves", {
      method: "POST",
      body: JSON.stringify({
        fromDate: leaveFrom,
        toDate: leaveTo,
        reason: leaveReason.trim(),
      }),
    });
    setLeaveReason("");
    Alert.alert("Submitted", "Leave request sent to Principal.");
    const res = await mobileApiFetch<{ leaves: LeaveItem[] }>("/operations/leaves");
    setLeaves(res.leaves);
  }

  async function cancelLeave(id: string) {
    await mobileApiFetch(`/operations/leaves/${id}`, { method: "DELETE" });
    const res = await mobileApiFetch<{ leaves: LeaveItem[] }>("/operations/leaves");
    setLeaves(res.leaves);
  }

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.title}>{session.user.displayName}</Text>
          <Text style={styles.role}>Teacher • {session.user.loginId}</Text>
        </View>
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {info && <Text style={styles.banner}>{info}</Text>}

        {sections.length > 0 && (tab === "attendance" || tab === "timetable" || tab === "marks") && (
          <View style={styles.sectionTabs}>
            {sections.map((sec) => (
              <TouchableOpacity
                key={sec.id}
                onPress={() => setSelectedId(sec.id)}
                style={[styles.secChip, selectedId === sec.id && styles.secChipActive]}
              >
                <Text
                  style={[
                    styles.secText,
                    selectedId === sec.id && styles.secTextActive,
                  ]}
                >
                  Class {sec.schoolClass.name}-{sec.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {tab === "attendance" && (
          <View style={styles.sectionBlock}>
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() =>
                setStudents((prev) => prev.map((s) => ({ ...s, status: "PRESENT" })))
              }
            >
              <Text style={styles.outlineBtnText}>Mark All Present</Text>
            </TouchableOpacity>

            {students.map((st, idx) => (
              <View key={st.enrollmentId} style={styles.cardRow}>
                <Text style={styles.studentName}>
                  {st.rollNo}. {st.fullName}
                </Text>
                <View style={styles.statusRow}>
                  {(["PRESENT", "ABSENT", "LATE"] as const).map((status) => (
                    <TouchableOpacity
                      key={status}
                      onPress={() => {
                        const copy = [...students];
                        copy[idx] = { ...st, status };
                        setStudents(copy);
                      }}
                      style={[
                        styles.statusBtn,
                        st.status === status &&
                          (status === "PRESENT"
                            ? styles.presentActive
                            : status === "ABSENT"
                              ? styles.absentActive
                              : styles.lateActive),
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          st.status === status && styles.statusTextActive,
                        ]}
                      >
                        {status[0]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}

            {students.length > 0 && (
              <TouchableOpacity style={styles.primaryBtn} onPress={submitAttendance}>
                <Text style={styles.primaryBtnText}>Submit Class Attendance</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {tab === "timetable" && (
          <View style={styles.sectionBlock}>
            <Text style={styles.heading}>Section Timetable</Text>
            {slots.length === 0 ? (
              <Text style={styles.muted}>No timetable slots assigned yet.</Text>
            ) : (
              slots.map((sl) => (
                <View key={sl.id} style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {DAYS[sl.dayOfWeek]} • Period {sl.periodNo} — {sl.subject.name}
                  </Text>
                  <Text style={styles.muted}>{sl.teacher.fullName}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "homework" && (
          <View style={styles.sectionBlock}>
            <View style={styles.card}>
              <Text style={styles.heading}>Post Homework</Text>
              <TextInput
                style={styles.input}
                value={hwTitle}
                onChangeText={setHwTitle}
                placeholder="Homework Title"
              />
              <TextInput
                style={[styles.input, { minHeight: 64 }]}
                value={hwDesc}
                onChangeText={setHwDesc}
                placeholder="Instructions..."
                multiline
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={postHomework}>
                <Text style={styles.primaryBtnText}>Publish Homework</Text>
              </TouchableOpacity>
            </View>

            {materials.map((m) => (
              <View key={m.id} style={styles.cardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    [{m.type}] {m.title}
                  </Text>
                  <Text style={styles.muted}>
                    Class {m.section.schoolClass.name}-{m.section.name} •{" "}
                    {m.subject.name}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => void deleteHomework(m.id)}>
                  <Text style={styles.deleteText}>Delete</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {tab === "marks" && (
          <View style={styles.sectionBlock}>
            <Text style={styles.heading}>
              {exams[0]?.name ?? "Exam"} — Marks Entry
            </Text>
            {markRows.map((r, idx) => (
              <View key={r.enrollmentId} style={styles.cardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentName}>
                    {r.rollNo}. {r.fullName}
                  </Text>
                  <Text style={styles.muted}>
                    Grade: {previewGrade(r.obtainedMarks, r.maxMarks)}
                  </Text>
                </View>
                <TextInput
                  style={styles.markInput}
                  keyboardType="numeric"
                  value={r.obtainedMarks}
                  onChangeText={(txt) => {
                    const copy = [...markRows];
                    copy[idx] = { ...r, obtainedMarks: txt };
                    setMarkRows(copy);
                  }}
                  placeholder="0-100"
                />
              </View>
            ))}
            {markRows.length > 0 && (
              <TouchableOpacity style={styles.primaryBtn} onPress={saveMarks}>
                <Text style={styles.primaryBtnText}>Save Exam Marks</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {tab === "more" && (
          <View style={styles.sectionBlock}>
            <View style={styles.card}>
              <Text style={styles.heading}>Apply for Leave</Text>
              <TextInput
                style={styles.input}
                value={leaveFrom}
                onChangeText={setLeaveFrom}
                placeholder="From (YYYY-MM-DD)"
              />
              <TextInput
                style={styles.input}
                value={leaveTo}
                onChangeText={setLeaveTo}
                placeholder="To (YYYY-MM-DD)"
              />
              <TextInput
                style={styles.input}
                value={leaveReason}
                onChangeText={setLeaveReason}
                placeholder="Reason"
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={applyLeave}>
                <Text style={styles.primaryBtnText}>Submit Leave</Text>
              </TouchableOpacity>
            </View>

            {leaves.map((l) => (
              <View key={l.id} style={styles.cardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {new Date(l.fromDate).toLocaleDateString()} →{" "}
                    {new Date(l.toDate).toLocaleDateString()} ({l.status})
                  </Text>
                  <Text style={styles.muted}>{l.reason}</Text>
                </View>
                {l.status !== "CANCELLED" && (
                  <TouchableOpacity onPress={() => void cancelLeave(l.id)}>
                    <Text style={styles.deleteText}>Cancel</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}

            <Text style={styles.heading}>School Circulars</Text>
            {circulars.map((c) => (
              <View key={c.id} style={styles.card}>
                <Text style={styles.cardTitle}>{c.title}</Text>
                <Text style={styles.muted}>{c.body}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        {(
          [
            { id: "attendance", label: "Attend" },
            { id: "timetable", label: "Schedule" },
            { id: "homework", label: "Homework" },
            { id: "marks", label: "Marks" },
            { id: "more", label: "More" },
          ] as const
        ).map((item) => (
          <TouchableOpacity
            key={item.id}
            onPress={() => setTab(item.id)}
            style={[styles.tabBtn, tab === item.id && styles.tabBtnActive]}
          >
            <Text
              style={[styles.tabText, tab === item.id && styles.tabTextActive]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f8fafc" },
  topBar: {
    backgroundColor: "#0f172a",
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { color: "#fff", fontSize: 16, fontWeight: "700" },
  role: { color: "#94a3b8", fontSize: 12, marginTop: 2 },
  logoutBtn: {
    backgroundColor: "#1e293b",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  logoutText: { color: "#e2e8f0", fontSize: 12, fontWeight: "600" },
  body: { padding: 16, gap: 10, paddingBottom: 32 },
  banner: {
    backgroundColor: "#ecfdf5",
    color: "#065f46",
    padding: 10,
    borderRadius: 8,
    fontSize: 12,
  },
  sectionTabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  secChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  secChipActive: { backgroundColor: "#4f46e5", borderColor: "#4f46e5" },
  secText: { fontSize: 12, fontWeight: "600", color: "#334155" },
  secTextActive: { color: "#fff" },
  sectionBlock: { gap: 10 },
  heading: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  muted: { fontSize: 12, color: "#64748b" },
  card: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  cardRow: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  cardTitle: { fontSize: 13, fontWeight: "700", color: "#0f172a" },
  studentName: { fontSize: 14, fontWeight: "600", color: "#0f172a" },
  statusRow: { flexDirection: "row", gap: 6 },
  statusBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
    justifyContent: "center",
  },
  presentActive: { backgroundColor: "#16a34a", borderColor: "#16a34a" },
  absentActive: { backgroundColor: "#dc2626", borderColor: "#dc2626" },
  lateActive: { backgroundColor: "#d97706", borderColor: "#d97706" },
  statusText: { fontSize: 12, fontWeight: "700", color: "#475569" },
  statusTextActive: { color: "#fff" },
  outlineBtn: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#fff",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  outlineBtnText: { fontSize: 12, fontWeight: "600", color: "#334155" },
  primaryBtn: {
    backgroundColor: "#4f46e5",
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  markInput: {
    width: 72,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
  },
  deleteText: { color: "#dc2626", fontSize: 12, fontWeight: "700" },
  bottomBar: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingBottom: 16,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
    borderRadius: 8,
  },
  tabBtnActive: { backgroundColor: "#eef2ff" },
  tabText: { fontSize: 11, fontWeight: "600", color: "#64748b" },
  tabTextActive: { color: "#4f46e5", fontWeight: "700" },
});
