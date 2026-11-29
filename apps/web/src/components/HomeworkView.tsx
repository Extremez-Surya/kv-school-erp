"use client";

import { useEffect, useState } from "react";
import { BookOpen, Plus, Trash2 } from "lucide-react";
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

interface MaterialItem {
  id: string;
  type: "HOMEWORK" | "NOTES" | "SYLLABUS";
  title: string;
  description: string;
  attachmentUrl: string | null;
  dueDate: string | null;
  createdAt: string;
  section: { name: string; schoolClass: { name: string } };
  subject: { name: string; code: string };
}

export function HomeworkView({
  sections,
  canManage,
  onStatus,
}: {
  sections: SectionItem[];
  canManage: boolean;
  onStatus: (msg: string) => void;
}) {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState("");
  const [type, setType] = useState<"HOMEWORK" | "NOTES" | "SYLLABUS">(
    "HOMEWORK"
  );
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    if (!sectionId && sections[0]?.id) {
      setSectionId(sections[0].id);
    }
  }, [sections, sectionId]);

  async function loadAll() {
    const [matRes, metaRes] = await Promise.all([
      apiFetch<{ materials: MaterialItem[] }>("/homework"),
      apiFetch<{ subjects: SubjectItem[] }>("/timetable/meta"),
    ]);
    setMaterials(matRes.materials);
    setSubjects(metaRes.subjects);
    if (metaRes.subjects[0]) setSubjectId(metaRes.subjects[0].id);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!sectionId || !subjectId) return;
    await apiFetch("/homework", {
      method: "POST",
      body: JSON.stringify({
        sectionId,
        subjectId,
        type,
        title,
        description,
        dueDate: dueDate || undefined,
      }),
    });
    setTitle("");
    setDescription("");
    setDueDate("");
    onStatus("Homework / Study material posted!");
    await loadAll();
  }

  async function handleDelete(id: string) {
    await apiFetch(`/homework/${id}`, { method: "DELETE" });
    onStatus("Study material removed.");
    await loadAll();
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <form
          onSubmit={handleCreate}
          className="glass-card rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-semibold text-slate-900 flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600" />
            Post Homework / Study Material
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as "HOMEWORK" | "NOTES" | "SYLLABUS")
              }
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            >
              <option value="HOMEWORK">Homework</option>
              <option value="NOTES">Class Notes</option>
              <option value="SYLLABUS">Syllabus</option>
            </select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
            />
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Chapter 4 Quadratic Equations Practice)"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            required
          />
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Instructions / questions..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
            required
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
          >
            Publish Material
          </button>
        </form>
      )}

      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h2 className="font-semibold text-slate-900 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-600" />
          Homework &amp; Study Materials ({materials.length})
        </h2>
        <div className="space-y-3">
          {materials.map((m) => (
            <div
              key={m.id}
              className="p-4 rounded-lg border border-slate-200 flex items-start justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                    {m.type}
                  </span>
                  <span className="text-xs font-semibold text-slate-900">
                    {m.title}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{m.description}</p>
                <div className="text-[11px] text-slate-400 mt-2">
                  Class {m.section.schoolClass.name}-{m.section.name} •{" "}
                  {m.subject.name}
                  {m.dueDate
                    ? ` • Due: ${new Date(m.dueDate).toLocaleDateString()}`
                    : ""}
                </div>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => void handleDelete(m.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
