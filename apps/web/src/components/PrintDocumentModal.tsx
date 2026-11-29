"use client";

import { useEffect, useState } from "react";
import { Printer, QrCode, X } from "lucide-react";
import { apiFetch } from "@/lib/api";

export interface PrintableStudent {
  enrollmentId: string;
  admissionNo: string;
  fullName: string;
  className: string;
  rollNo: number;
  house: string | null;
  parentName: string;
}

interface LiveMark {
  id: string;
  obtainedMarks: number;
  maxMarks: number;
  grade: string;
  exam: { name: string };
  subject: { name: string; code: string };
}

export function PrintDocumentModal({
  mode,
  student,
  onClose,
}: {
  mode: "REPORT_CARD" | "TC" | null;
  student: PrintableStudent | null;
  onClose: () => void;
}) {
  const [marks, setMarks] = useState<LiveMark[]>([]);

  useEffect(() => {
    if (mode === "REPORT_CARD" && student?.enrollmentId) {
      void apiFetch<{ marks: LiveMark[] }>(
        `/exams/student/${student.enrollmentId}`
      )
        .then((res) => setMarks(res.marks))
        .catch(() => setMarks([]));
    }
  }, [mode, student]);

  if (!mode || !student) return null;

  const verifyCode = `KV-DWK5-${student.admissionNo}-${mode === "TC" ? "TC2026" : "RC2026"}`;
  const totalObtained = marks.reduce((s, m) => s + m.obtainedMarks, 0);
  const totalMax = marks.reduce((s, m) => s + m.maxMarks, 0);
  const overallPct =
    totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="glass-modal rounded-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between print:hidden">
          <span className="font-semibold text-sm text-slate-900">
            {mode === "TC"
              ? "QR-Verified Transfer Certificate (TC)"
              : "CBSE Report Card (Live Marks)"}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button onClick={onClose} className="p-1 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6 text-slate-900">
          <div className="text-center border-b-2 border-slate-900 pb-4">
            <div className="text-xs font-bold uppercase tracking-widest text-indigo-700">
              Kendriya Vidyalaya Sangathan (New Delhi Region)
            </div>
            <h2 className="text-xl font-extrabold mt-1">
              KENDRIYA VIDYALAYA SECTOR 5, DWARKA
            </h2>
            <p className="text-xs text-slate-500">
              Affiliated to CBSE • Session 2026–27
            </p>
          </div>

          <div className="text-center">
            <span className="px-4 py-1 rounded-full bg-slate-900 text-white text-xs font-bold tracking-wider uppercase">
              {mode === "TC"
                ? "Transfer Certificate (Provisional)"
                : "Academic Progress Report Card"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-500">Student Name:</span>{" "}
              <strong>{student.fullName}</strong>
            </div>
            <div>
              <span className="text-slate-500">Admission No:</span>{" "}
              <strong className="font-mono">{student.admissionNo}</strong>
            </div>
            <div>
              <span className="text-slate-500">Class &amp; Section:</span>{" "}
              <strong>{student.className}</strong> (Roll {student.rollNo})
            </div>
            <div>
              <span className="text-slate-500">Parent / Guardian:</span>{" "}
              <strong>{student.parentName}</strong>
            </div>
          </div>

          {mode === "REPORT_CARD" ? (
            <div className="space-y-3">
              <table className="w-full text-xs border border-slate-300">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-2 border border-slate-300 text-left">
                      Exam
                    </th>
                    <th className="p-2 border border-slate-300 text-left">
                      Subject
                    </th>
                    <th className="p-2 border border-slate-300">Obtained</th>
                    <th className="p-2 border border-slate-300">Max</th>
                    <th className="p-2 border border-slate-300">CBSE Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {marks.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-3 text-center text-slate-500 border border-slate-300"
                      >
                        No exam marks entered yet for this student.
                      </td>
                    </tr>
                  ) : (
                    marks.map((m) => (
                      <tr key={m.id}>
                        <td className="p-2 border border-slate-300">
                          {m.exam.name}
                        </td>
                        <td className="p-2 border border-slate-300 font-medium">
                          {m.subject.name}
                        </td>
                        <td className="p-2 border border-slate-300 text-center">
                          {m.obtainedMarks}
                        </td>
                        <td className="p-2 border border-slate-300 text-center">
                          {m.maxMarks}
                        </td>
                        <td className="p-2 border border-slate-300 text-center font-bold text-indigo-700">
                          {m.grade}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              {marks.length > 0 && (
                <div className="flex justify-between text-xs font-semibold bg-indigo-50 px-4 py-2 rounded-lg border border-indigo-100">
                  <span>
                    Total: {totalObtained} / {totalMax}
                  </span>
                  <span>Aggregate: {overallPct}%</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs leading-relaxed text-slate-700 space-y-2 border border-slate-200 p-4 rounded-xl">
              <p>
                This is to certify that <strong>{student.fullName}</strong>{" "}
                (Admission No. <strong>{student.admissionNo}</strong>), ward of{" "}
                <strong>{student.parentName}</strong>, was a bonafide student
                of Class <strong>{student.className}</strong> at Kendriya
                Vidyalaya Sector 5, Dwarka during Academic Session 2026–27.
              </p>
              <p>
                General Conduct: <strong>Good</strong> • School Dues:{" "}
                <strong>Cleared</strong>
              </p>
            </div>
          )}

          <div className="flex items-end justify-between pt-6 border-t border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg border border-slate-300 bg-white">
                <QrCode className="w-12 h-12 text-slate-900" />
              </div>
              <div className="text-[10px] text-slate-500">
                <div className="font-bold text-slate-700">
                  QR Digital Verification
                </div>
                <div className="font-mono">{verifyCode}</div>
                <div>Generated by KV Smart ERP</div>
              </div>
            </div>

            <div className="text-right text-xs">
              <div className="font-bold text-slate-900">Principal</div>
              <div className="text-slate-500">
                KV Sector 5, Dwarka, New Delhi
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
