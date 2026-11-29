"use client";

import { useEffect, useState } from "react";
import { Award, CheckCircle2, Plus, Save, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface SectionItem {
  id: string;
  name: string;
  schoolClass: { name: string };
}

interface SubjectItem {
  id: string;
  code: string;
  name: string;
}

interface ExamItem {
  id: string;
  name: string;
  maxMarks: number;
  isPublished: boolean;
}

interface MarkRow {
  enrollmentId: string;
  rollNo: number;
  admissionNo: string;
  fullName: string;
  obtainedMarks: number | null;
  maxMarks: number;
  grade: string | null;
  remarks: string | null;
}

function previewGrade(marks: number | null, max: number): string {
  if (marks === null || Number.isNaN(marks)) return "-";
  const pct = (marks / max) * 100;
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

export function ExamsView({
  sections,
  isExecutive,
  canEnterMarks,
  onStatus,
}: {
  sections: SectionItem[];
  isExecutive: boolean;
  canEnterMarks: boolean;
  onStatus: (msg: string) => void;
}) {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [examId, setExamId] = useState("");
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState("");
  const [rows, setRows] = useState<MarkRow[]>([]);
  const [pi, setPi] = useState(0);
  const [passPct, setPassPct] = useState(0);
  const [newExamName, setNewExamName] = useState("");

  useEffect(() => {
    void loadInit();
  }, []);

  useEffect(() => {
    if (!sectionId && sections[0]?.id) {
      setSectionId(sections[0].id);
    }
  }, [sections, sectionId]);

  useEffect(() => {
    if (examId && sectionId && subjectId) {
      void loadMarks();
    }
  }, [examId, sectionId, subjectId]);

  async function loadInit() {
    const [exRes, metaRes] = await Promise.all([
      apiFetch<{ exams: ExamItem[] }>("/exams"),
      apiFetch<{ subjects: SubjectItem[] }>("/timetable/meta"),
    ]);
    setExams(exRes.exams);
    setSubjects(metaRes.subjects);
    if (exRes.exams[0]) setExamId(exRes.exams[0].id);
    if (metaRes.subjects[0]) setSubjectId(metaRes.subjects[0].id);
  }

  async function loadMarks() {
    const res = await apiFetch<{
      analytics: { performanceIndex: number; passPercentage: number };
      rows: MarkRow[];
    }>(`/exams/${examId}/marks?sectionId=${sectionId}&subjectId=${subjectId}`);
    setRows(res.rows);
    setPi(res.analytics.performanceIndex);
    setPassPct(res.analytics.passPercentage);
  }

  async function saveMarks() {
    const entries = rows
      .filter((r) => r.obtainedMarks !== null)
      .map((r) => ({
        studentEnrollmentId: r.enrollmentId,
        obtainedMarks: Number(r.obtainedMarks),
        remarks: r.remarks ?? undefined,
      }));
    if (entries.length === 0) return;

    await apiFetch(`/exams/${examId}/marks`, {
      method: "POST",
      body: JSON.stringify({ sectionId, subjectId, entries }),
    });
    onStatus(`Saved marks for ${entries.length} students & recalculated KVS PI.`);
    await loadMarks();
  }

  async function publishResults() {
    if (!examId) return;
    await apiFetch(`/exams/${examId}/publish`, { method: "POST" });
    onStatus("Exam results published to Student & Parent Mobile Apps!");
    await loadInit();
  }

  async function clearMark(enrollmentId: string) {
    if (!examId || !subjectId) return;
    await apiFetch(`/exams/${examId}/marks/${enrollmentId}?subjectId=${subjectId}`, {
      method: "DELETE",
    });
    onStatus("Mark cleared.");
    await loadMarks();
  }

  async function createExam(e: React.FormEvent) {
    e.preventDefault();
    if (!newExamName.trim()) return;
    await apiFetch("/exams", {
      method: "POST",
      body: JSON.stringify({ name: newExamName.trim(), maxMarks: 100 }),
    });
    setNewExamName("");
    onStatus("New exam created!");
    await loadInit();
  }

  const currentExam = exams.find((e) => e.id === examId);

  return (
    <div className="space-y-6">
      {isExecutive && (
        <form
          onSubmit={createExam}
          className="glass-card rounded-2xl p-4 flex flex-wrap items-center gap-3"
        >
          <input
            type="text"
            value={newExamName}
            onChange={(e) => setNewExamName(e.target.value)}
            placeholder="New Exam Name (e.g. Half Yearly 2026)"
            className="flex-1 min-w-56 px-3 py-2 rounded-lg border border-slate-300 text-xs"
            required
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Exam
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-5">
          <div className="text-xs text-slate-500 uppercase font-medium">
            KVS Performance Index (PI)
          </div>
          <div className="text-2xl font-bold text-indigo-600 mt-1">{pi}</div>
        </div>
        <div className="glass-card rounded-2xl p-5">
          <div className="text-xs text-slate-500 uppercase font-medium">
            Section Pass %
          </div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">
            {passPct}%
          </div>
        </div>
        <div className="glass-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 uppercase font-medium">
              Result Status
            </div>
            <div className="text-sm font-bold text-slate-900 mt-1">
              {currentExam?.isPublished ? "PUBLISHED" : "DRAFT"}
            </div>
          </div>
          {isExecutive && currentExam && !currentExam.isPublished && (
            <button
              onClick={() => void publishResults()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Publish
            </button>
          )}
        </div>
      </div>

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-600" />
            CBSE Marks Entry &amp; Auto-Grading
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={examId}
              onChange={(e) => setExamId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name} (Max {ex.maxMarks})
                </option>
              ))}
            </select>
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  Class {s.schoolClass.name}-{s.name}
                </option>
              ))}
            </select>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
            {canEnterMarks && (
              <button
                onClick={() => void saveMarks()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
              >
                <Save className="w-3.5 h-3.5" />
                Save Marks
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 pr-4">Roll</th>
                <th className="py-2 pr-4">Admission No</th>
                <th className="py-2 pr-4">Student Name</th>
                <th className="py-2 pr-4">Marks (/ {currentExam?.maxMarks ?? 100})</th>
                <th className="py-2 pr-4">CBSE Grade</th>
                <th className="py-2 pr-4">Teacher Remarks</th>
                {canEnterMarks && <th className="py-2">Action</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={r.enrollmentId} className="border-b border-slate-100">
                  <td className="py-2.5 pr-4 font-mono">{r.rollNo}</td>
                  <td className="py-2.5 pr-4 text-slate-500">
                    {r.admissionNo}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">
                    {r.fullName}
                  </td>
                  <td className="py-2.5 pr-4">
                    <input
                      type="number"
                      min={0}
                      max={r.maxMarks}
                      disabled={!canEnterMarks}
                      value={r.obtainedMarks ?? ""}
                      onChange={(e) => {
                        const copy = [...rows];
                        const val =
                          e.target.value === "" ? null : Number(e.target.value);
                        copy[idx] = { ...r, obtainedMarks: val };
                        setRows(copy);
                      }}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </td>
                  <td className="py-2.5 pr-4 font-bold text-indigo-700">
                    {previewGrade(r.obtainedMarks, r.maxMarks)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <input
                      type="text"
                      disabled={!canEnterMarks}
                      value={r.remarks ?? ""}
                      onChange={(e) => {
                        const copy = [...rows];
                        copy[idx] = { ...r, remarks: e.target.value };
                        setRows(copy);
                      }}
                      placeholder="Optional remark"
                      className="w-full max-w-xs px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </td>
                  {canEnterMarks && (
                    <td className="py-2.5">
                      {r.obtainedMarks !== null && (
                        <button
                          type="button"
                          onClick={() => void clearMark(r.enrollmentId)}
                          className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
                        >
                          <Trash2 className="w-3 h-3" />
                          Clear
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
