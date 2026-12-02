"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  HistoryCreateExamResponse,
  HistoryGradedExamResponse,
  getHistoryCreateExam,
  getHistoryGradedExam,
  gradeSubmission,
} from "@/app/services/teacherService";

const formatDateTime = (value?: string | null) => {
  if (!value) return "---";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())} • ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

const getEditWindowStatus = (gradeAt?: string | null) => {
  if (!gradeAt) return { editable: true, remainingLabel: "" };
  const gradedMs = new Date(gradeAt).getTime();
  if (isNaN(gradedMs)) return { editable: true, remainingLabel: "" };
  const remainingMs = gradedMs + EDIT_WINDOW_MS - Date.now();
  if (remainingMs <= 0) {
    return { editable: false, remainingLabel: "Quá hạn 24 giờ" };
  }
  const hours = Math.floor(remainingMs / (60 * 60 * 1000));
  const minutes = Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000));
  if (hours >= 1) {
    return { editable: true, remainingLabel: `Còn ${hours}g ${minutes}p để sửa` };
  }
  return { editable: true, remainingLabel: `Còn ${Math.max(1, minutes)}p để sửa` };
};

export default function HistoryGradedExamPage() {
  const [exams, setExams] = useState<HistoryCreateExamResponse[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>("");

  const [gradedList, setGradedList] = useState<HistoryGradedExamResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Edit modal state
  const [editingItem, setEditingItem] = useState<HistoryGradedExamResponse | null>(null);
  const [editScore, setEditScore] = useState("");
  const [editFeedback, setEditFeedback] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Load exam options for filter dropdown
  useEffect(() => {
    getHistoryCreateExam()
      .then((data) => setExams(Array.isArray(data) ? data : []))
      .catch(() => setExams([]));
  }, []);

  // Load graded exam history
  const loadGradedHistory = useCallback(async (examId?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getHistoryGradedExam(examId || undefined);
      setGradedList(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Không thể tải lịch sử các bài kiểm tra đã chấm."
      );
      setGradedList([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGradedHistory(selectedExamId || undefined);
  }, [selectedExamId, loadGradedHistory]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return gradedList;
    return gradedList.filter(
      (item) =>
        item.fullName.toLowerCase().includes(q) ||
        item.studentCode.toLowerCase().includes(q) ||
        item.examTitle.toLowerCase().includes(q) ||
        item.classCode.toLowerCase().includes(q) ||
        (item.feedback && item.feedback.toLowerCase().includes(q))
    );
  }, [gradedList, searchQuery]);

  const stats = useMemo(() => {
    const total = gradedList.length;
    const scores = gradedList.map((i) => Number(i.score)).filter((n) => !Number.isNaN(n));
    const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    const max = scores.length > 0 ? Math.max(...scores) : null;
    const min = scores.length > 0 ? Math.min(...scores) : null;
    return { total, avg, max, min };
  }, [gradedList]);

  const openEditModal = (item: HistoryGradedExamResponse) => {
    setEditingItem(item);
    setEditScore(String(item.score ?? ""));
    setEditFeedback(item.feedback || "");
  };

  const closeEditModal = () => {
    if (isSaving) return;
    setEditingItem(null);
    setEditScore("");
    setEditFeedback("");
  };

  const handleUpdateGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const parsedScore = Number(editScore);
    if (editScore.trim() === "" || Number.isNaN(parsedScore) || parsedScore < 0 || parsedScore > 10) {
      setToast({ type: "error", message: "Điểm số phải nằm trong khoảng từ 0 đến 10." });
      return;
    }
    if (!editFeedback.trim()) {
      setToast({ type: "error", message: "Nhận xét (feedback) không được để trống." });
      return;
    }

    setIsSaving(true);
    try {
      const res = await gradeSubmission(editingItem.historyId, {
        score: parsedScore,
        feedback: editFeedback.trim(),
      });
      setGradedList((prev) =>
        prev.map((row) =>
          row.historyId === editingItem.historyId
            ? {
                ...row,
                score: res.score,
                feedback: res.feedback,
                gradeAt: res.gradeAt,
                statusGrading: res.statusGrading,
              }
            : row
        )
      );
      setToast({
        type: "success",
        message: res.message || "Cập nhật điểm và nhận xét thành công!",
      });
      setEditingItem(null);
    } catch (err: unknown) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Không thể cập nhật điểm.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] antialiased">
      <main className="w-full px-6 pt-6 pb-10 max-w-7xl mx-auto">
        {/* Header */}
        <section className="relative w-full rounded-2xl bg-white p-6 mb-6 shadow-sm border border-slate-100 overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <nav className="flex items-center gap-1 text-xs text-slate-500 font-semibold mb-1">
                <Link
                  href="/pages/teacher/dashboard/exam/historyCreateExam"
                  className="hover:text-[#00236f] transition-colors"
                >
                  Quản lý bài thi
                </Link>
                <span>/</span>
                <span className="text-[#00236f]">Lịch sử bài đã chấm</span>
              </nav>
              <h1 className="text-2xl lg:text-3xl font-bold text-[#00236f] tracking-tight">
                Lịch Sử Bài Kiểm Tra Đã Chấm
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Tra cứu toàn bộ điểm số, nhận xét bạn đã chấm cho sinh viên và cập nhật điểm nhanh khi cần.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-4 bg-[#eff4ff] px-5 py-3 rounded-xl border border-blue-100">
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">
                    Tổng đã chấm
                  </span>
                  <span className="text-xl font-bold text-[#00236f]">
                    {isLoading ? "--" : stats.total}
                  </span>
                </div>
                <div className="w-px h-8 bg-blue-200"></div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">
                    Điểm TB
                  </span>
                  <span className="text-xl font-bold text-emerald-700">
                    {isLoading || stats.avg === null ? "--" : stats.avg.toFixed(2)}
                  </span>
                </div>
                <div className="w-px h-8 bg-blue-200"></div>
                <div className="flex flex-col">
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">
                    Cao / Thấp
                  </span>
                  <span className="text-sm font-bold text-slate-800 mt-1">
                    {isLoading || stats.max === null ? "--" : `${stats.max} / ${stats.min}`}
                  </span>
                </div>
              </div>

              <Link
                href="/pages/teacher/dashboard/exam/receiveExam"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#00236f] text-white hover:bg-[#1e3a8a] text-sm font-semibold shadow-sm transition-all"
              >
                <span className="material-symbols-outlined text-[18px]">assignment_turned_in</span>
                <span>Chấm bài mới</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Filter Toolbar */}
        <section className="w-full bg-white rounded-xl p-4 shadow-sm mb-6 border border-slate-100 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[260px]">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên sinh viên, MSSV, tên kỳ thi, lớp hoặc nhận xét..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#eff4ff] text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#00236f]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[260px]">
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full bg-[#eff4ff] text-slate-900 text-sm font-semibold rounded-xl py-2.5 px-3 pr-8 appearance-none focus:outline-none focus:ring-2 focus:ring-[#00236f] cursor-pointer"
              >
                <option value="">Tất cả kỳ thi đã chấm</option>
                {exams.map((exam) => (
                  <option key={exam.examId} value={exam.examId}>
                    [{exam.subjectCode}] {exam.title}
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined text-slate-500 text-[20px] absolute right-2.5 top-2.5 pointer-events-none">
                expand_more
              </span>
            </div>

            <button
              type="button"
              onClick={() => loadGradedHistory(selectedExamId || undefined)}
              disabled={isLoading}
              title="Tải lại"
              className="h-10 px-3 rounded-xl bg-[#eff4ff] text-slate-600 hover:text-[#00236f] hover:bg-[#e5eeff] transition-colors disabled:opacity-50"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  isLoading ? "animate-spin" : ""
                }`}
              >
                refresh
              </span>
            </button>
          </div>
        </section>

        {/* Error */}
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <span className="material-symbols-outlined text-red-600">error</span>
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => loadGradedHistory(selectedExamId || undefined)}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 bg-slate-100 rounded-xl"></div>
            ))}
          </div>
        )}

        {/* Empty */}
        {!isLoading && !error && filteredList.length === 0 && (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-100 shadow-sm flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-[#eff4ff] text-[#00236f] flex items-center justify-center mb-4">
              <span className="material-symbols-outlined text-[34px]">fact_check</span>
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              {gradedList.length === 0
                ? "Chưa có bài kiểm tra nào được chấm"
                : "Không tìm thấy kết quả phù hợp"}
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md">
              {gradedList.length === 0
                ? "Sau khi bạn chấm điểm cho sinh viên tại mục Nhận bài của sinh viên, lịch sử chấm sẽ xuất hiện tại đây."
                : "Thử thay đổi từ khóa tìm kiếm hoặc chọn kỳ thi khác."}
            </p>
          </div>
        )}

        {/* Graded History Table */}
        {!isLoading && !error && filteredList.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#eff4ff] text-[#00236f] text-xs uppercase font-bold tracking-wider">
                    <th className="py-3.5 px-4">Sinh viên</th>
                    <th className="py-3.5 px-4">Kỳ thi &amp; Lớp</th>
                    <th className="py-3.5 px-4 text-center">Điểm số</th>
                    <th className="py-3.5 px-4">Nhận xét (Feedback)</th>
                    <th className="py-3.5 px-4">Thời điểm chấm</th>
                    <th className="py-3.5 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredList.map((item) => (
                    <tr key={item.historyId} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-slate-900">{item.fullName}</div>
                        <div className="text-xs font-mono text-slate-500 mt-0.5">
                          {item.studentCode}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-slate-800">{item.examTitle}</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-blue-50 text-[#00236f] text-[11px] font-bold">
                          Lớp: {item.classCode}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top text-center">
                        <span className="inline-flex items-baseline gap-0.5 px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 font-bold text-base">
                          {item.score}
                          <span className="text-xs font-normal text-emerald-700">/10</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top max-w-sm">
                        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                          {item.feedback}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(item.gradeAt)}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                        {(() => {
                          const editStatus = getEditWindowStatus(item.gradeAt);
                          if (!editStatus.editable) {
                            return (
                              <span
                                title="Đã quá 24 giờ kể từ lần chấm đầu tiên — không thể sửa điểm và nhận xét"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-500 text-xs font-semibold"
                              >
                                <span className="material-symbols-outlined text-[15px]">lock</span>
                                <span>Đã khóa</span>
                              </span>
                            );
                          }
                          return (
                            <div className="flex flex-col items-end gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#00236f] text-slate-700 hover:text-[#00236f] text-xs font-semibold transition-all cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[15px]">edit</span>
                                <span>Sửa điểm &amp; nhận xét</span>
                              </button>
                              {editStatus.remainingLabel && (
                                <span className="text-[11px] text-amber-700 font-medium">
                                  {editStatus.remainingLabel}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Edit Grade Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-bold text-[#00236f]">Cập Nhật Điểm &amp; Nhận Xét</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingItem.fullName} ({editingItem.studentCode}) • {editingItem.examTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={isSaving}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleUpdateGrade} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Điểm số (0 – 10) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.25}
                  value={editScore}
                  disabled={isSaving}
                  onChange={(e) => setEditScore(e.target.value)}
                  className="w-32 px-3 py-2 rounded-xl border border-slate-200 font-mono text-lg font-bold text-[#00236f] focus:outline-none focus:ring-2 focus:ring-[#00236f]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nhận xét của giảng viên <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={4}
                  value={editFeedback}
                  disabled={isSaving}
                  onChange={(e) => setEditFeedback(e.target.value)}
                  placeholder="Nhập nhận xét cho sinh viên..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00236f] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={isSaving}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-sm font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#00236f] text-white hover:bg-[#1e3a8a] text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      isSaving ? "animate-spin" : ""
                    }`}
                  >
                    {isSaving ? "progress_activity" : "save"}
                  </span>
                  <span>Lưu thay đổi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-semibold ${
            toast.type === "success"
              ? "bg-[#00236f] text-white border-blue-400/30"
              : "bg-red-800 text-white border-red-500/40"
          }`}
        >
          <span
            className={`material-symbols-outlined text-[20px] ${
              toast.type === "success" ? "text-[#4edea3]" : "text-red-200"
            }`}
          >
            {toast.type === "success" ? "check_circle" : "error"}
          </span>
          <span className="max-w-sm">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="p-1 rounded-lg hover:bg-white/20 transition-colors ml-1"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}
    </div>
  );
}
