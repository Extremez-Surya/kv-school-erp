"use client";

import { useEffect, useState } from "react";
import { CalendarClock, RefreshCw, Trash2, UserCheck } from "lucide-react";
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

interface TeacherItem {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string | null;
}

interface SlotItem {
  id: string;
  dayOfWeek: number;
  periodNo: number;
  startTime: string;
  endTime: string;
  roomNo: string | null;
  subject: SubjectItem;
  teacher: { id: string; employeeCode: string; fullName: string };
}

interface SubstitutionItem {
  id: string;
  timetableSlot: {
    dayOfWeek: number;
    periodNo: number;
    section: { name: string; schoolClass: { name: string } };
    subject: { name: string };
  };
  absentTeacher: { fullName: string };
  substituteTeacher: { fullName: string };
}

const DAYS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
];

export function TimetableView({
  sections,
  canEdit,
  onStatus,
}: {
  sections: SectionItem[];
  canEdit: boolean;
  onStatus: (msg: string) => void;
}) {
  const [selectedSectionId, setSelectedSectionId] = useState(
    sections[0]?.id ?? ""
  );
  const [slots, setSlots] = useState<SlotItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [substitutions, setSubstitutions] = useState<SubstitutionItem[]>([]);

  // Slot builder state
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [periodNo, setPeriodNo] = useState(1);
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [roomNo, setRoomNo] = useState("R-101");
  const [error, setError] = useState<string | null>(null);

  // Substitution helper state
  const [subSlot, setSubSlot] = useState<SlotItem | null>(null);
  const [freeTeachers, setFreeTeachers] = useState<TeacherItem[]>([]);
  const [subTeacherId, setSubTeacherId] = useState("");

  useEffect(() => {
    void loadMetaAndSubs();
  }, []);

  useEffect(() => {
    if (selectedSectionId) {
      void loadSlots(selectedSectionId);
    } else if (sections[0]?.id) {
      setSelectedSectionId(sections[0].id);
    }
  }, [selectedSectionId, sections]);

  async function loadMetaAndSubs() {
    const today = new Date().toISOString().slice(0, 10);
    const [meta, subs] = await Promise.all([
      apiFetch<{ subjects: SubjectItem[]; teachers: TeacherItem[] }>(
        "/timetable/meta"
      ),
      apiFetch<{ substitutions: SubstitutionItem[] }>(
        `/timetable/substitutions?date=${today}`
      ),
    ]);
    setSubjects(meta.subjects);
    setTeachers(meta.teachers);
    if (meta.subjects[0]) setSubjectId(meta.subjects[0].id);
    if (meta.teachers[0]) setTeacherId(meta.teachers[0].id);
    setSubstitutions(subs.substitutions);
  }

  async function loadSlots(sectionId: string) {
    const res = await apiFetch<{ slots: SlotItem[] }>(
      `/timetable/section/${sectionId}`
    );
    setSlots(res.slots);
  }

  async function saveSlot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch("/timetable/slots", {
        method: "POST",
        body: JSON.stringify({
          sectionId: selectedSectionId,
          dayOfWeek,
          periodNo,
          startTime: `0${7 + periodNo}:20`.slice(-5),
          endTime: `0${8 + periodNo}:00`.slice(-5),
          subjectId,
          teacherId,
          roomNo,
        }),
      });
      onStatus("Timetable slot saved (clash-free verified)!");
      await loadSlots(selectedSectionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save slot");
    }
  }

  async function openSubstitution(slot: SlotItem) {
    setSubSlot(slot);
    const today = new Date().toISOString().slice(0, 10);
    const res = await apiFetch<{ freeTeachers: TeacherItem[] }>(
      `/timetable/substitutions/free-teachers?date=${today}&dayOfWeek=${slot.dayOfWeek}&periodNo=${slot.periodNo}`
    );
    setFreeTeachers(res.freeTeachers);
    setSubTeacherId(res.freeTeachers[0]?.id ?? "");
  }

  async function assignSubstitution() {
    if (!subSlot || !subTeacherId) return;
    const today = new Date().toISOString().slice(0, 10);
    await apiFetch("/timetable/substitutions", {
      method: "POST",
      body: JSON.stringify({
        date: today,
        timetableSlotId: subSlot.id,
        substituteTeacherId: subTeacherId,
      }),
    });
    onStatus("Substitute teacher assigned for today!");
    setSubSlot(null);
    await loadMetaAndSubs();
  }

  async function removeSlot(slotId: string) {
    await apiFetch(`/timetable/slots/${slotId}`, { method: "DELETE" });
    onStatus("Timetable slot removed.");
    await loadSlots(selectedSectionId);
  }

  async function cancelSubstitution(subId: string) {
    await apiFetch(`/timetable/substitutions/${subId}`, { method: "DELETE" });
    onStatus("Substitution cancelled.");
    await loadMetaAndSubs();
  }

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-indigo-600" />
              Master Timetable Grid
            </h2>
            <p className="text-xs text-slate-500">
              Automatic teacher-clash prevention across all sections
            </p>
          </div>
          <select
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                Class {s.schoolClass.name}-{s.name}
              </option>
            ))}
          </select>
        </div>

        {canEdit && (
          <form
            onSubmit={saveSlot}
            className="grid grid-cols-2 md:grid-cols-6 gap-2.5 p-4 rounded-xl bg-slate-50 border border-slate-200"
          >
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {DAYS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
            <select
              value={periodNo}
              onChange={(e) => setPeriodNo(Number(e.target.value))}
              className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((p) => (
                <option key={p} value={p}>
                  Period {p}
                </option>
              ))}
            </select>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={roomNo}
              onChange={(e) => setRoomNo(e.target.value)}
              placeholder="Room"
              className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
            >
              Assign Slot
            </button>
          </form>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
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
                  <td className="py-3 pr-3 font-semibold text-slate-700">
                    {day.label}
                  </td>
                  {[1, 2, 3, 4, 5, 6].map((p) => {
                    const slot = slots.find(
                      (s) => s.dayOfWeek === day.id && s.periodNo === p
                    );
                    return (
                      <td key={p} className="py-2 px-2 align-top">
                        {slot ? (
                          <div className="p-2 rounded-lg bg-indigo-50/70 border border-indigo-100 space-y-1">
                            <div className="font-semibold text-indigo-950">
                              {slot.subject.name}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              {slot.teacher.fullName}
                            </div>
                            {canEdit && (
                              <div className="flex items-center gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => void openSubstitution(slot)}
                                  className="inline-flex items-center gap-1 text-[10px] text-indigo-600 hover:underline font-medium"
                                >
                                  <RefreshCw className="w-2.5 h-2.5" />
                                  Substitute
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void removeSlot(slot.id)}
                                  className="inline-flex items-center gap-0.5 text-[10px] text-red-600 hover:underline font-medium"
                                >
                                  <Trash2 className="w-2.5 h-2.5" />
                                  Remove
                                </button>
                              </div>
                            )}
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

      {subSlot && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
          <div className="font-semibold text-sm text-amber-950 flex items-center gap-2">
            <UserCheck className="w-4 h-4" />
            Smart Substitution: Period {subSlot.periodNo} (
            {subSlot.subject.name} — {subSlot.teacher.fullName} absent)
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={subTeacherId}
              onChange={(e) => setSubTeacherId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-amber-300 bg-white text-xs"
            >
              {freeTeachers.length === 0 ? (
                <option value="">No free teachers in this period</option>
              ) : (
                freeTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.department ?? "General"})
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              disabled={!subTeacherId}
              onClick={() => void assignSubstitution()}
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-medium"
            >
              Assign Substitute
            </button>
            <button
              type="button"
              onClick={() => setSubSlot(null)}
              className="text-xs text-slate-600 underline"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {substitutions.length > 0 && (
        <div className="glass-card rounded-2xl p-6 space-y-3">
          <h3 className="font-semibold text-slate-900 text-sm">
            Today&apos;s Active Substitutions
          </h3>
          <div className="space-y-2">
            {substitutions.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between"
              >
                <span>
                  <strong>
                    Class {s.timetableSlot.section.schoolClass.name}-
                    {s.timetableSlot.section.name}
                  </strong>{" "}
                  • Period {s.timetableSlot.periodNo} (
                  {s.timetableSlot.subject.name})
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-slate-600">
                    {s.absentTeacher.fullName} →{" "}
                    <strong className="text-emerald-700">
                      {s.substituteTeacher.fullName}
                    </strong>
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void cancelSubstitution(s.id)}
                      className="text-red-600 hover:underline font-medium"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
