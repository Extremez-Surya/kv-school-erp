"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, Layers, Plus, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface SectionOption {
  id: string;
  name: string;
  schoolClass: { name: string };
}

interface TeacherOption {
  id: string;
  fullName: string;
}

export function AcademicSetupPanel({
  sections,
  onCreated,
}: {
  sections: SectionOption[];
  onCreated: (msg: string) => void;
}) {
  const [className, setClassName] = useState("X");
  const [sectionName, setSectionName] = useState("B");
  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [ctSectionId, setCtSectionId] = useState(sections[0]?.id ?? "");
  const [ctTeacherId, setCtTeacherId] = useState("");
  const [fromSecId, setFromSecId] = useState(sections[0]?.id ?? "");
  const [toSecId, setToSecId] = useState(sections[1]?.id ?? sections[0]?.id ?? "");

  useEffect(() => {
    void apiFetch<{ teachers: TeacherOption[] }>("/timetable/meta")
      .then((res) => {
        setTeachers(res.teachers);
        if (res.teachers[0]) setCtTeacherId(res.teachers[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!ctSectionId && sections[0]) setCtSectionId(sections[0].id);
    if (!fromSecId && sections[0]) setFromSecId(sections[0].id);
    if (!toSecId && (sections[1] || sections[0])) {
      setToSecId((sections[1] ?? sections[0]).id);
    }
  }, [sections, ctSectionId, fromSecId, toSecId]);

  async function addSection(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/academics/sections", {
      method: "POST",
      body: JSON.stringify({ className, sectionName }),
    });
    onCreated(`Section ${className}-${sectionName.toUpperCase()} ready!`);
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch("/academics/subjects", {
      method: "POST",
      body: JSON.stringify({ code: subCode, name: subName }),
    });
    setSubCode("");
    setSubName("");
    onCreated(`Subject ${subName} added!`);
  }

  async function assignClassTeacher(e: React.FormEvent) {
    e.preventDefault();
    if (!ctSectionId || !ctTeacherId) return;
    await apiFetch(`/academics/sections/${ctSectionId}/class-teacher`, {
      method: "PATCH",
      body: JSON.stringify({ teacherId: ctTeacherId }),
    });
    onCreated("Class Teacher assigned!");
  }

  async function promoteSection(e: React.FormEvent) {
    e.preventDefault();
    if (!fromSecId || !toSecId || fromSecId === toSecId) return;
    if (!window.confirm("Move all active students from source section to target section?")) {
      return;
    }
    const res = await apiFetch<{ movedCount: number }>("/academics/students/promote", {
      method: "POST",
      body: JSON.stringify({ fromSectionId: fromSecId, toSectionId: toSecId }),
    });
    onCreated(`Promoted/moved ${res.movedCount} students!`);
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <form
        onSubmit={addSection}
        className="glass-card rounded-2xl p-5 space-y-3"
      >
        <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-indigo-600" />
          Add Class Section
        </h3>
        <div className="flex gap-2 text-xs">
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="Class (I-XII)"
            className="w-28 px-3 py-2 rounded-lg border border-slate-300"
            required
          />
          <input
            type="text"
            value={sectionName}
            onChange={(e) => setSectionName(e.target.value)}
            placeholder="Section (A-D)"
            className="w-28 px-3 py-2 rounded-lg border border-slate-300"
            required
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 text-white font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </form>

      <form
        onSubmit={addSubject}
        className="glass-card rounded-2xl p-5 space-y-3"
      >
        <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-indigo-600" />
          Add CBSE Subject
        </h3>
        <div className="flex gap-2 text-xs">
          <input
            type="text"
            value={subCode}
            onChange={(e) => setSubCode(e.target.value)}
            placeholder="Code (SCI-086)"
            className="w-28 px-3 py-2 rounded-lg border border-slate-300"
            required
          />
          <input
            type="text"
            value={subName}
            onChange={(e) => setSubName(e.target.value)}
            placeholder="Subject Name"
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300"
            required
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 text-white font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </form>

      <form
        onSubmit={assignClassTeacher}
        className="glass-card rounded-2xl p-5 space-y-3"
      >
        <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
          Assign Class Teacher
        </h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <select
            value={ctSectionId}
            onChange={(e) => setCtSectionId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                Class {s.schoolClass.name}-{s.name}
              </option>
            ))}
          </select>
          <select
            value={ctTeacherId}
            onChange={(e) => setCtTeacherId(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-indigo-600 text-white font-medium"
          >
            Assign
          </button>
        </div>
      </form>

      <form
        onSubmit={promoteSection}
        className="glass-card rounded-2xl p-5 space-y-3"
      >
        <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
          <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-600" />
          Bulk Promote / Transfer Section
        </h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <select
            value={fromSecId}
            onChange={(e) => setFromSecId(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                From: {s.schoolClass.name}-{s.name}
              </option>
            ))}
          </select>
          <select
            value={toSecId}
            onChange={(e) => setToSecId(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                To: {s.schoolClass.name}-{s.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-amber-600 text-white font-medium"
          >
            Move All
          </button>
        </div>
      </form>
    </div>
  );
}
