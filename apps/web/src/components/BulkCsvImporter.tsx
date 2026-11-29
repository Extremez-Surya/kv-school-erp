"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface ParsedStudentRow {
  admissionNo: string;
  fullName: string;
  dob: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  className: string;
  sectionName: string;
  rollNo: number;
  house?: string;
  parentName: string;
  parentPhone: string;
  relation: "FATHER" | "MOTHER" | "GUARDIAN";
}

const SAMPLE_CSV = `admissionNo,fullName,dob,gender,className,sectionName,rollNo,house,parentName,parentPhone,relation
ADM-2026-201,Rohan Sharma,2011-04-12,MALE,X,A,21,Shivaji,Mahesh Sharma,9811002011,FATHER
ADM-2026-202,Ananya Verma,2011-09-23,FEMALE,X,A,22,Tagore,Sunita Verma,9811002012,MOTHER
ADM-2026-203,Kabir Singh,2011-11-05,MALE,X,A,23,Ashoka,Harpreet Singh,9811002013,FATHER`;

export function BulkCsvImporter({
  onImported,
}: {
  onImported: (msg: string) => void;
}) {
  const [rows, setRows] = useState<ParsedStudentRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kv-students-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? "").trim();
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          setError("CSV file must include header row and at least 1 student.");
          return;
        }

        const headers = lines[0].split(",").map((h) => h.trim());
        const parsed: ParsedStudentRow[] = lines.slice(1).map((line) => {
          const cols = line.split(",").map((c) => c.trim());
          const obj: Record<string, string> = {};
          headers.forEach((h, i) => {
            obj[h] = cols[i] ?? "";
          });
          return {
            admissionNo: obj.admissionNo,
            fullName: obj.fullName,
            dob: obj.dob,
            gender: (obj.gender as "MALE" | "FEMALE" | "OTHER") || "MALE",
            className: obj.className,
            sectionName: obj.sectionName,
            rollNo: Number(obj.rollNo),
            house: obj.house || undefined,
            parentName: obj.parentName,
            parentPhone: obj.parentPhone,
            relation:
              (obj.relation as "FATHER" | "MOTHER" | "GUARDIAN") || "FATHER",
          };
        });

        setRows(parsed);
      } catch {
        setError("Could not parse CSV. Please use the template format.");
      }
    };
    reader.readAsText(file);
  }

  async function submitImport() {
    if (rows.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ importedCount: number }>(
        "/academics/students/bulk-import",
        {
          method: "POST",
          body: JSON.stringify({ students: rows }),
        }
      );
      setRows([]);
      setFileName("");
      onImported(
        `Successfully imported ${res.importedCount} students + auto-provisioned Parent & Student logins!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-card rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            Bulk CSV Student &amp; Parent Onboarding
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload a CSV file to auto-create Student IDs, Parent IDs,
            Enrollments, and Family Links in one transaction.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadTemplate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV Template
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          {fileName ? `Selected: ${fileName}` : "Choose CSV File"}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {rows.length > 0 && (
          <button
            type="button"
            disabled={loading}
            onClick={submitImport}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-medium"
          >
            {loading ? "Importing..." : `Import ${rows.length} Students Now`}
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="py-2 px-3 text-left">Admission No</th>
                <th className="py-2 px-3 text-left">Name</th>
                <th className="py-2 px-3 text-left">Class</th>
                <th className="py-2 px-3 text-left">Roll</th>
                <th className="py-2 px-3 text-left">Parent</th>
                <th className="py-2 px-3 text-left">Phone</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 8).map((r) => (
                <tr key={r.admissionNo} className="border-t border-slate-100">
                  <td className="py-2 px-3 font-mono">{r.admissionNo}</td>
                  <td className="py-2 px-3 font-medium">{r.fullName}</td>
                  <td className="py-2 px-3">
                    {r.className}-{r.sectionName}
                  </td>
                  <td className="py-2 px-3">{r.rollNo}</td>
                  <td className="py-2 px-3">{r.parentName}</td>
                  <td className="py-2 px-3 font-mono">{r.parentPhone}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 8 && (
            <div className="p-2 text-center text-xs text-slate-500 bg-slate-50">
              + {rows.length - 8} more rows ready to import
            </div>
          )}
        </div>
      )}
    </div>
  );
}
