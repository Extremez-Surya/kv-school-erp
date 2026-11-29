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
import { mobileApiFetch, type MobileSession } from "../lib/api";

type FamilyTab = "home" | "timetable" | "homework" | "results" | "notices";

interface ChildSummary {
  id: string;
  fullName: string;
  admissionNo: string;
  enrollments: {
    id: string;
    sectionId: string;
    rollNo: number;
    section?: { name: string; schoolClass: { name: string } };
    attendanceRecords: { date: string; status: string }[];
  }[];
}

interface SlotItem {
  id: string;
  dayOfWeek: number;
  periodNo: number;
  subject: { name: string };
  teacher: { fullName: string };
}

interface MaterialItem {
  id: string;
  type: string;
  title: string;
  description: string;
  subject: { name: string };
  section: { id: string };
}

interface PublishedResult {
  id: string;
  examMarks: {
    id: string;
    obtainedMarks: number;
    maxMarks: number;
    grade: string;
    exam: { name: string };
    subject: { name: string };
  }[];
}

interface CircularItem {
  id: string;
  title: string;
  body: string;
}

const DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function FamilyScreen({
  session,
  onLogout,
}: {
  session: MobileSession;
  onLogout: () => void;
}) {
  const [tab, setTab] = useState<FamilyTab>("home");
  const [children, setChildren] = useState<ChildSummary[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [results, setResults] = useState<PublishedResult[]>([]);
  const [circulars, setCirculars] = useState<CircularItem[]>([]);

  // Parent leave
  const [fromDate, setFromDate] = useState("2026-12-01");
  const [toDate, setToDate] = useState("2026-12-02");
  const [reason, setReason] = useState("");

  useEffect(() => {
    void loadData();
  }, []);

  const activeChild = children[selectedIdx];
  const activeEnrollment = activeChild?.enrollments[0];

  useEffect(() => {
    if (activeEnrollment?.sectionId) {
      void mobileApiFetch<{ slots: SlotItem[] }>(
        `/timetable/section/${activeEnrollment.sectionId}`
      )
        .then((res) => setSlots(res.slots))
        .catch(() => setSlots([]));
    }
  }, [activeEnrollment?.sectionId]);

  async function loadData() {
    try {
      const [attRes, hwRes, resRes, circRes] = await Promise.all([
        mobileApiFetch<{ children: ChildSummary[] }>("/attendance/my"),
        mobileApiFetch<{ materials: MaterialItem[] }>("/homework"),
        mobileApiFetch<{ results: PublishedResult[] }>("/exams/my-results"),
        mobileApiFetch<{ circulars: CircularItem[] }>("/circulars"),
      ]);
      setChildren(attRes.children);
      setMaterials(hwRes.materials);
      setResults(resRes.results);
      setCirculars(circRes.circulars);
    } catch {
      // Gracefully handled in UI
    }
  }

  async function markRead(circularId: string) {
    await mobileApiFetch(`/circulars/${circularId}/read`, { method: "POST" });
    Alert.alert("Acknowledged", "Circular read receipt recorded.");
  }

  async function applyLeave() {
    if (!reason.trim()) return;
    await mobileApiFetch("/operations/leaves", {
      method: "POST",
      body: JSON.stringify({ fromDate, toDate, reason: reason.trim() }),
    });
    setReason("");
    Alert.alert("Submitted", "Leave request sent to Class Teacher.");
  }

  const records = activeEnrollment?.attendanceRecords ?? [];
  const present = records.filter((r) => r.status !== "ABSENT").length;
  const pct =
    records.length > 0 ? Math.round((present / records.length) * 100) : 100;

  const filteredMaterials = activeEnrollment?.sectionId
    ? materials.filter((m) => m.section.id === activeEnrollment.sectionId)
    : materials;

  const activeResult = results.find((r) => r.id === activeEnrollment?.id);

  return (
    <View style={styles.root}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.title}>{session.user.displayName}</Text>
          <Text style={styles.role}>{session.user.role} • KV Smart Campus</Text>
        </View>
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {children.length > 1 && (
          <View style={styles.chipRow}>
            {children.map((c, idx) => (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedIdx(idx)}
                style={[styles.chip, selectedIdx === idx && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedIdx === idx && styles.chipTextActive,
                  ]}
                >
                  {c.fullName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {tab === "home" && activeChild && (
          <View style={styles.sectionBlock}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{activeChild.fullName}</Text>
              <Text style={styles.cardSub}>
                Adm: {activeChild.admissionNo}
                {activeEnrollment?.section
                  ? ` • Class ${activeEnrollment.section.schoolClass.name}-${activeEnrollment.section.name} (Roll ${activeEnrollment.rollNo})`
                  : ""}
              </Text>
              <Text style={styles.pctBadge}>Attendance: {pct}%</Text>
            </View>

            <Text style={styles.sectionTitle}>Recent Attendance</Text>
            {records.length === 0 ? (
              <Text style={styles.cardSub}>No attendance marked yet.</Text>
            ) : (
              records.slice(0, 10).map((r, i) => (
                <View key={i} style={styles.rowCard}>
                  <Text style={styles.cardSub}>
                    {new Date(r.date).toLocaleDateString()}
                  </Text>
                  <Text
                    style={{
                      fontWeight: "700",
                      fontSize: 12,
                      color: r.status === "ABSENT" ? "#dc2626" : "#16a34a",
                    }}
                  >
                    {r.status}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "timetable" && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Weekly Class Timetable</Text>
            {slots.length === 0 ? (
              <Text style={styles.cardSub}>No timetable published yet.</Text>
            ) : (
              slots.map((s) => (
                <View key={s.id} style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {DAYS[s.dayOfWeek]} • Period {s.periodNo} — {s.subject.name}
                  </Text>
                  <Text style={styles.cardSub}>{s.teacher.fullName}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "homework" && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Homework &amp; Study Material</Text>
            {filteredMaterials.length === 0 ? (
              <Text style={styles.cardSub}>No homework posted yet.</Text>
            ) : (
              filteredMaterials.map((m) => (
                <View key={m.id} style={styles.card}>
                  <Text style={styles.cardTitle}>
                    [{m.type}] {m.title}
                  </Text>
                  <Text style={styles.cardSub}>
                    {m.subject.name} • {m.description}
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "results" && (
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionTitle}>Published Exam Results</Text>
            {!activeResult || activeResult.examMarks.length === 0 ? (
              <Text style={styles.cardSub}>
                No published exam results yet.
              </Text>
            ) : (
              activeResult.examMarks.map((m) => (
                <View key={m.id} style={styles.rowCard}>
                  <View>
                    <Text style={styles.cardTitle}>{m.subject.name}</Text>
                    <Text style={styles.cardSub}>{m.exam.name}</Text>
                  </View>
                  <Text style={styles.gradeBadge}>
                    {m.obtainedMarks}/{m.maxMarks} ({m.grade})
                  </Text>
                </View>
              ))
            )}
          </View>
        )}

        {tab === "notices" && (
          <View style={styles.sectionBlock}>
            {session.user.role === "PARENT" && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Apply Leave for Child</Text>
                <TextInput
                  style={styles.input}
                  value={fromDate}
                  onChangeText={setFromDate}
                  placeholder="From (YYYY-MM-DD)"
                />
                <TextInput
                  style={styles.input}
                  value={toDate}
                  onChangeText={setToDate}
                  placeholder="To (YYYY-MM-DD)"
                />
                <TextInput
                  style={styles.input}
                  value={reason}
                  onChangeText={setReason}
                  placeholder="Reason for absence"
                />
                <TouchableOpacity style={styles.primaryBtn} onPress={applyLeave}>
                  <Text style={styles.primaryBtnText}>Submit Leave</Text>
                </TouchableOpacity>
              </View>
            )}

            <Text style={styles.sectionTitle}>School Circulars</Text>
            {circulars.map((c) => (
              <TouchableOpacity
                key={c.id}
                style={styles.card}
                onPress={() => void markRead(c.id)}
              >
                <Text style={styles.cardTitle}>{c.title}</Text>
                <Text style={styles.cardSub}>{c.body}</Text>
                <Text style={styles.readHint}>
                  Tap to acknowledge read receipt
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        {(
          [
            { id: "home", label: "Home" },
            { id: "timetable", label: "Timetable" },
            { id: "homework", label: "Homework" },
            { id: "results", label: "Results" },
            { id: "notices", label: "Notices" },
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
  body: { padding: 16, gap: 12, paddingBottom: 32 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  chipActive: { backgroundColor: "#4f46e5", borderColor: "#4f46e5" },
  chipText: { fontSize: 12, fontWeight: "600", color: "#334155" },
  chipTextActive: { color: "#fff" },
  sectionBlock: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  card: {
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 6,
  },
  rowCard: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  cardSub: { fontSize: 12, color: "#475569" },
  pctBadge: {
    marginTop: 4,
    color: "#16a34a",
    fontWeight: "700",
    fontSize: 14,
  },
  gradeBadge: { fontSize: 13, fontWeight: "800", color: "#4f46e5" },
  readHint: { marginTop: 4, fontSize: 11, color: "#4f46e5", fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: "#4f46e5",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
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
