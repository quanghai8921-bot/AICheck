"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  DetailAnswerOfStudentResponse,
  HistoryCreateExamResponse,
  HistoryGradedExamResponse,
  ReceiveExamOfStudentResponse,
  getHistoryCreateExam,
  getHistoryGradedExam,
  getStudentSubmissions,
  getSubmissionAIReport,
  gradeSubmission,
} from "@/app/services/teacherService";

type TabFilter = "all" | "pending" | "notSubmitted" | "aiRisk";

interface GradeDraft {
  score: string;
  feedback: string;
}

interface ParsedStylometryItem {
  comment: string;
  evidence: string[];
}

const parseStylometryField = (raw?: string | null): ParsedStylometryItem => {
  if (!raw || !raw.trim()) {
    return { comment: "Chưa có dữ liệu phân tích.", evidence: [] };
  }
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string") {
      return { comment: parsed, evidence: [] };
    }
    if (parsed && typeof parsed === "object") {
      const evidence: string[] = Array.isArray(parsed.evidence)
        ? parsed.evidence.map((e: unknown) => String(e).trim()).filter(Boolean)
        : typeof parsed.evidence === "string" && parsed.evidence.trim()
        ? [parsed.evidence.trim()]
        : [];
      if (typeof parsed.comment === "string" && parsed.comment.trim()) {
        return { comment: parsed.comment.trim(), evidence };
      }
      const fallbackParts = Object.entries(parsed)
        .filter(([k, v]) => k !== "evidence" && v !== null && v !== undefined && String(v).trim() !== "")
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v)}`);
      return {
        comment: fallbackParts.length > 0 ? fallbackParts.join(" • ") : "Chưa có nhận xét chi tiết.",
        evidence,
      };
    }
  } catch {
    return { comment: raw, evidence: [] };
  }
  return { comment: raw, evidence: [] };
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "---";
  const d = new Date(value);
  if (isNaN(d.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())} • ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

const getInitials = (fullName?: string) => {
  if (!fullName) return "SV";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const isExamEnded = (endAt?: string | null) => {
  if (!endAt) return false;
  const end = new Date(endAt).getTime();
  if (isNaN(end)) return false;
  return Date.now() >= end;
};

function ReceiveExamContent() {
  const searchParams = useSearchParams();
  const initialExamId = searchParams.get("examId") || "";

  const [exams, setExams] = useState<HistoryCreateExamResponse[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>(initialExamId);
  const [isLoadingExams, setIsLoadingExams] = useState(true);
  const [examsError, setExamsError] = useState<string | null>(null);

  const [submissions, setSubmissions] = useState<ReceiveExamOfStudentResponse[]>([]);
  const [gradedList, setGradedList] = useState<HistoryGradedExamResponse[]>([]);
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Per-historyId grading form state
  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Detail AI Report & Stylometry modal state
  const [detailTarget, setDetailTarget] = useState<ReceiveExamOfStudentResponse | null>(null);
  const [detailData, setDetailData] = useState<DetailAnswerOfStudentResponse | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const handleOpenDetail = async (item: ReceiveExamOfStudentResponse) => {
    if (!item.historyId) return;
    setDetailTarget(item);
    setDetailData(null);
    setDetailError(null);
    setIsLoadingDetail(true);
    try {
      const data = await getSubmissionAIReport(item.historyId);
      setDetailData(data);
    } catch (err: unknown) {
      setDetailError(
        err instanceof Error ? err.message : "Không thể tải chi tiết báo cáo AI và Stylometry."
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCloseDetail = () => {
    setDetailTarget(null);
    setDetailData(null);
    setDetailError(null);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // 1. Load teacher's created exams
  const loadExams = useCallback(async () => {
    setIsLoadingExams(true);
    setExamsError(null);
    try {
      const data = await getHistoryCreateExam();
      const sorted = (Array.isArray(data) ? data : []).sort((a, b) => {
        const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tB - tA;
      });
      setExams(sorted);

      setSelectedExamId((prev) => {
        if (prev && sorted.some((e) => e.examId === prev)) return prev;
        if (initialExamId && sorted.some((e) => e.examId === initialExamId)) return initialExamId;
        const firstEnded = sorted.find((e) => isExamEnded(e.endAt));
        return firstEnded?.examId || sorted[0]?.examId || "";
      });
    } catch (err: unknown) {
      setExamsError(err instanceof Error ? err.message : "Không thể tải danh sách kỳ thi.");
    } finally {
      setIsLoadingExams(false);
    }
  }, [initialExamId]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const selectedExam = useMemo(
    () => exams.find((e) => e.examId === selectedExamId) || null,
    [exams, selectedExamId]
  );

  // 2. Load ungraded student submissions & graded history (for metrics) of selected exam
  const loadSubmissions = useCallback(async (examId: string) => {
    if (!examId) {
      setSubmissions([]);
      setGradedList([]);
      setSubmissionsError(null);
      return;
    }

    setIsLoadingSubmissions(true);
    setSubmissionsError(null);

    try {
      const [subList, graded] = await Promise.all([
        getStudentSubmissions(examId),
        getHistoryGradedExam(examId).catch(() => []),
      ]);

      const safeSubs = Array.isArray(subList) ? subList : [];
      const safeGraded = Array.isArray(graded) ? graded : [];
      setSubmissions(safeSubs);
      setGradedList(safeGraded);

      const nextDrafts: Record<string, GradeDraft> = {};
      for (const s of safeSubs) {
        if (s.historyId) {
          nextDrafts[s.historyId] = { score: "", feedback: "" };
        }
      }
      setDrafts(nextDrafts);
    } catch (err: unknown) {
      setSubmissions([]);
      setGradedList([]);
      setSubmissionsError(
        err instanceof Error ? err.message : "Không thể tải danh sách bài nộp của sinh viên."
      );
    } finally {
      setIsLoadingSubmissions(false);
    }
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      loadSubmissions(selectedExamId);
    }
  }, [selectedExamId, loadSubmissions]);

  // 3. Metrics derived from ungraded submissions + graded history of this exam
  const metrics = useMemo(() => {
    const ungradedSubmitted = submissions.filter((s) => s.statusSubmission === "SUBMITTED");
    const notSubmittedCount = submissions.length - ungradedSubmitted.length;
    const gradedCount = gradedList.length;
    const pendingCount = ungradedSubmitted.length;
    const submittedCount = pendingCount + gradedCount;
    const totalStudents = submissions.length + gradedCount;
    const aiRiskList = ungradedSubmitted.filter(
      (s) => s.statusFlag === "FLAGGED" || s.statusFlag === "SUSPECTED"
    );

    const scores = gradedList
      .map((s) => Number(s.score))
      .filter((n) => !Number.isNaN(n));
    const avgScore =
      scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
    const maxScore = scores.length > 0 ? Math.max(...scores) : null;
    const minScore = scores.length > 0 ? Math.min(...scores) : null;

    const submitPercent =
      totalStudents > 0 ? Math.round((submittedCount / totalStudents) * 1000) / 10 : 0;
    const gradedPercent =
      submittedCount > 0 ? Math.round((gradedCount / submittedCount) * 1000) / 10 : 0;

    return {
      totalStudents,
      submittedCount,
      notSubmittedCount,
      gradedCount,
      pendingCount,
      aiRiskCount: aiRiskList.length,
      avgScore,
      maxScore,
      minScore,
      submitPercent,
      gradedPercent,
    };
  }, [submissions, gradedList]);

  // 4. Filter ungraded submissions
  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((item) => {
      const matchesSearch =
        !q ||
        item.fullName.toLowerCase().includes(q) ||
        item.studentCode.toLowerCase().includes(q);
      if (!matchesSearch) return false;

      if (activeTab === "pending") {
        return item.statusSubmission === "SUBMITTED";
      }
      if (activeTab === "notSubmitted") {
        return item.statusSubmission !== "SUBMITTED";
      }
      if (activeTab === "aiRisk") {
        return item.statusFlag === "FLAGGED" || item.statusFlag === "SUSPECTED";
      }
      return true;
    });
  }, [submissions, searchQuery, activeTab]);

  // 5. Grading handler — moves submission out of receive queue into graded history
  const updateDraft = (historyId: string, field: keyof GradeDraft, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [historyId]: {
        score: prev[historyId]?.score ?? "",
        feedback: prev[historyId]?.feedback ?? "",
        [field]: value,
      },
    }));
  };

  const handleSaveGrade = async (item: ReceiveExamOfStudentResponse) => {
    if (!item.historyId) return;
    const historyId = item.historyId;
    const draft = drafts[historyId] || { score: "", feedback: "" };

    const parsedScore = Number(draft.score);
    if (draft.score.trim() === "" || Number.isNaN(parsedScore) || parsedScore < 0 || parsedScore > 10) {
      setToast({ type: "error", message: "Điểm số phải là số hợp lệ từ 0 đến 10." });
      return;
    }

    if (!draft.feedback.trim()) {
      setToast({ type: "error", message: "Vui lòng nhập nhận xét (feedback) cho sinh viên." });
      return;
    }

    setSavingId(historyId);
    try {
      const res = await gradeSubmission(historyId, {
        score: parsedScore,
        feedback: draft.feedback.trim(),
      });

      // Remove from receive queue and move into gradedList for metrics
      setSubmissions((prev) => prev.filter((s) => s.historyId !== historyId));
      setGradedList((prev) => [
        {
          historyId: res.historyId,
          examId: selectedExamId,
          examTitle: selectedExam?.title || "",
          classCode: "",
          studentId: item.studentId,
          studentCode: item.studentCode,
          fullName: item.fullName,
          score: res.score,
          feedback: res.feedback,
          statusGrading: res.statusGrading,
          gradeAt: res.gradeAt,
        },
        ...prev,
      ]);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[historyId];
        return next;
      });
      setToast({
        type: "success",
        message: `Đã chấm điểm cho ${item.fullName} — bài đã chuyển sang Lịch sử đã chấm.`,
      });
    } catch (err: unknown) {
      setToast({
        type: "error",
        message: err instanceof Error ? err.message : "Chấm điểm thất bại. Vui lòng thử lại.",
      });
    } finally {
      setSavingId(null);
    }
  };

  const renderAiBadge = (flag?: string | null, reportId?: string | null, isSubmitted?: boolean) => {
    if (!isSubmitted) {
      return {
        level: "none" as const,
        label: "Chưa nộp bài",
        badgeClass: "bg-slate-100 text-slate-500",
        dotClass: "bg-slate-400",
        desc: "Sinh viên chưa nộp bài kiểm tra nên chưa có dữ liệu phân tích AI.",
      };
    }
    if (!reportId || !flag) {
      return {
        level: "processing" as const,
        label: "Đang phân tích AI...",
        badgeClass: "bg-sky-100 text-sky-800",
        dotClass: "bg-sky-500 animate-pulse",
        desc: "Bài nộp đã được gửi sang hệ thống AI Check để phân tích Stylometry, Perplexity và Burstiness.",
      };
    }
    if (flag === "FLAGGED") {
      return {
        level: "high" as const,
        label: "Cảnh báo cao (FLAGGED)",
        badgeClass: "bg-red-600 text-white",
        dotClass: "bg-white animate-ping",
        desc: "Hệ thống AI phát hiện dấu hiệu bất thường cao về văn phong hoặc cấu trúc sinh tự động. Giảng viên nên kiểm tra kỹ trước khi chốt điểm.",
      };
    }
    if (flag === "SUSPECTED") {
      return {
        level: "moderate" as const,
        label: "Nghi vấn (SUSPECTED)",
        badgeClass: "bg-amber-100 text-amber-800",
        dotClass: "bg-amber-500",
        desc: "Bài làm có một số chỉ số văn phong cần theo dõi thêm. Giảng viên nên đối chiếu với bài làm trước đó.",
      };
    }
    return {
      level: "low" as const,
      label: "An toàn (SAFE)",
      badgeClass: "bg-emerald-100 text-emerald-800",
      dotClass: "bg-emerald-500",
      desc: "Các chỉ số Stylometry, Perplexity và Burstiness nằm trong ngưỡng tự nhiên an toàn.",
    };
  };

  return (
    <div className="bg-slate-50 font-sans text-slate-900 antialiased min-h-screen flex flex-col">
      <div className="flex flex-1">
        <main className="flex-1 w-full px-6 bg-slate-50 pb-10 pt-6">
          <div className="flex flex-col w-full max-w-7xl mx-auto">
            {/* Breadcrumbs & Header Title */}
            <div className="flex flex-col gap-2 mb-6">
              <div className="flex items-center gap-1 text-xs text-slate-500">
                <Link
                  href="/pages/teacher/dashboard/exam/historyCreateExam"
                  className="hover:text-blue-900 transition-colors"
                >
                  Quản lý bài thi
                </Link>
                <span className="material-symbols-outlined text-[14px]">chevron_right</span>
                <span className="text-slate-900 font-semibold">Nhận bài của sinh viên &amp; Chấm điểm</span>
              </div>
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="flex flex-col max-w-3xl">
                  <h1 className="text-2xl lg:text-3xl text-slate-900 tracking-tight font-bold">
                    Nhận Bài &amp; Chấm Điểm Sinh Viên
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Theo dõi danh sách sinh viên của lớp sau khi kỳ thi kết thúc, kiểm tra cờ phân tích AI và chấm điểm kèm nhận xét trực tiếp.
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start lg:self-auto">
                  <Link
                    href="/pages/teacher/dashboard/exam/historyGradedExam"
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-900 text-white hover:bg-blue-950 text-sm font-semibold transition-all shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[18px]">fact_check</span>
                    <span>Lịch sử đã chấm</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Academic Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
              {/* Stat 1 */}
              <div className="relative overflow-hidden rounded-xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                      Tiến Độ Thu Bài
                    </span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-3xl text-blue-900 font-bold">
                        {isLoadingSubmissions ? "--" : metrics.submittedCount}
                      </span>
                      <span className="text-lg text-slate-500 font-semibold">
                        / {isLoadingSubmissions ? "--" : metrics.totalStudents} SV
                      </span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">assignment_turned_in</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-900 h-full rounded-full transition-all duration-500"
                      style={{ width: `${metrics.submitPercent}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between items-center mt-1.5 text-xs text-slate-500">
                    <span className="text-emerald-700 font-semibold">{metrics.submitPercent}% đã nộp</span>
                    <span>{metrics.notSubmittedCount} chưa nộp</span>
                  </div>
                </div>
              </div>

              {/* Stat 2 */}
              <div className="relative overflow-hidden rounded-xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                      Tiến Độ Chấm Điểm
                    </span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-3xl text-slate-900 font-bold">
                        {isLoadingSubmissions ? "--" : metrics.gradedCount}
                      </span>
                      <span className="text-lg text-slate-500 font-semibold">
                        / {isLoadingSubmissions ? "--" : metrics.submittedCount} Bài
                      </span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">fact_check</span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${metrics.gradedPercent}%` }}
                    ></div>
                  </div>
                  <div className="flex justify-between items-center mt-1.5 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">
                      Còn {metrics.pendingCount} bài cần chấm
                    </span>
                    <span className="text-blue-900 font-bold">{metrics.gradedPercent}%</span>
                  </div>
                </div>
              </div>

              {/* Stat 3 */}
              <div className="relative overflow-hidden rounded-xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                      Cảnh Báo Liêm Chính AI
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-3xl text-red-600 font-bold">
                        {isLoadingSubmissions ? "--" : String(metrics.aiRiskCount).padStart(2, "0")}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-semibold">
                        Flagged / Suspected
                      </span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">smart_toy</span>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-1.5 text-slate-500 text-xs">
                  <span className="material-symbols-outlined text-red-600 text-[18px]">warning</span>
                  <span>Bài làm có cờ cảnh báo từ hệ thống AI Check</span>
                </div>
              </div>

              {/* Stat 4 */}
              <div className="relative overflow-hidden rounded-xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-slate-500 uppercase font-semibold tracking-wider">
                      Điểm Trung Bình Đã Chấm
                    </span>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-3xl text-blue-900 font-bold">
                        {metrics.avgScore !== null ? metrics.avgScore.toFixed(2) : "--"}
                      </span>
                      <span className="text-lg text-slate-500 font-semibold">/ 10</span>
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]">analytics</span>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Cao nhất:{" "}
                    <strong className="text-slate-900">
                      {metrics.maxScore !== null ? metrics.maxScore : "--"}
                    </strong>
                  </span>
                  <span>
                    Thấp nhất:{" "}
                    <strong className="text-slate-900">
                      {metrics.minScore !== null ? metrics.minScore : "--"}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Filtration & Exam Selector Bar */}
            <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 mb-6 flex flex-col xl:flex-row gap-4 justify-between items-center">
              <div className="flex items-center gap-3 w-full xl:w-auto">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-[20px]">menu_book</span>
                </div>
                <div className="flex flex-col flex-1 xl:min-w-[360px]">
                  <label className="text-xs text-slate-500 font-semibold">
                    Chọn kỳ thi cần nhận bài &amp; chấm điểm
                  </label>
                  <div className="relative mt-0.5">
                    <select
                      className="w-full bg-slate-100 text-slate-900 text-sm font-semibold rounded-xl py-2 px-3 pr-8 appearance-none focus:outline-none focus:ring-2 focus:ring-blue-900/20 cursor-pointer disabled:opacity-60"
                      value={selectedExamId}
                      disabled={isLoadingExams || exams.length === 0}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                    >
                      {exams.length === 0 ? (
                        <option value="">
                          {isLoadingExams ? "Đang tải danh sách kỳ thi..." : "Chưa có kỳ thi nào"}
                        </option>
                      ) : (
                        exams.map((exam) => {
                          const ended = isExamEnded(exam.endAt);
                          return (
                            <option key={exam.examId} value={exam.examId}>
                              [{exam.subjectCode}] {exam.title} • Kết thúc: {formatDateTime(exam.endAt)}{" "}
                              {ended ? "(Đã hết giờ)" : "(Chưa hết giờ)"}
                            </option>
                          );
                        })
                      )}
                    </select>
                    <span className="material-symbols-outlined text-slate-500 text-[20px] absolute right-2.5 top-2 pointer-events-none">
                      expand_more
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selectedExamId && loadSubmissions(selectedExamId)}
                  disabled={!selectedExamId || isLoadingSubmissions}
                  title="Tải lại danh sách bài nộp"
                  className="mt-4 p-2 rounded-xl bg-slate-100 text-slate-600 hover:text-blue-900 hover:bg-slate-200 transition-all disabled:opacity-50"
                >
                  <span
                    className={`material-symbols-outlined text-[20px] ${
                      isLoadingSubmissions ? "animate-spin" : ""
                    }`}
                  >
                    refresh
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto justify-end">
                {/* Status Tabs */}
                <div className="flex flex-wrap items-center bg-slate-100 p-1 rounded-xl gap-0.5">
                  <button
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "all"
                        ? "bg-white text-blue-900 font-bold shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                    onClick={() => setActiveTab("all")}
                    type="button"
                  >
                    Tất cả chưa chấm ({submissions.length})
                  </button>
                  <button
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "pending"
                        ? "bg-white text-blue-900 font-bold shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                    onClick={() => setActiveTab("pending")}
                    type="button"
                  >
                    Cần chấm ({metrics.pendingCount})
                  </button>
                  <button
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "notSubmitted"
                        ? "bg-white text-slate-900 font-bold shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                    onClick={() => setActiveTab("notSubmitted")}
                    type="button"
                  >
                    Chưa nộp ({metrics.notSubmittedCount})
                  </button>
                  <button
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-red-600 text-xs font-semibold transition-all ${
                      activeTab === "aiRisk" ? "bg-red-100 font-bold" : "hover:bg-red-50"
                    }`}
                    onClick={() => setActiveTab("aiRisk")}
                    type="button"
                  >
                    <span className="w-2 h-2 rounded-full bg-red-600"></span>
                    <span>Rủi ro AI ({metrics.aiRiskCount})</span>
                  </button>
                </div>

                {/* Search Input */}
                <div className="relative w-full sm:w-60">
                  <span className="material-symbols-outlined text-slate-400 text-[18px] absolute left-3 top-2.5">
                    search
                  </span>
                  <input
                    className="w-full bg-slate-100 text-slate-900 text-sm rounded-xl pl-9 pr-3 py-2 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-900/20 transition-all placeholder:text-slate-400"
                    placeholder="Tìm tên sinh viên, MSSV..."
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Exams Load Error */}
            {examsError && (
              <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <span className="material-symbols-outlined text-red-600">error</span>
                  <span>{examsError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadExams}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                >
                  Thử lại
                </button>
              </div>
            )}

            {/* Submissions Error / Exam Not Ended Notice */}
            {submissionsError && (
              <div className="mb-6 p-5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-amber-600 text-[24px] mt-0.5">
                    schedule
                  </span>
                  <div>
                    <h3 className="font-bold text-sm">Chưa thể nhận bài kiểm tra</h3>
                    <p className="text-xs text-amber-800 mt-1">{submissionsError}</p>
                    {selectedExam && !isExamEnded(selectedExam.endAt) && (
                      <p className="text-xs text-amber-700 mt-1">
                        Kỳ thi kết thúc lúc: <strong>{formatDateTime(selectedExam.endAt)}</strong>. Giảng viên chỉ có thể nhận bài và chấm điểm sau khi hết giờ làm bài.
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selectedExamId && loadSubmissions(selectedExamId)}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 flex-shrink-0"
                >
                  Kiểm tra lại
                </button>
              </div>
            )}

            {/* Loading State */}
            {isLoadingSubmissions && (
              <div className="flex flex-col gap-4">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-xl p-6 border border-slate-200 animate-pulse flex flex-col xl:flex-row gap-6"
                  >
                    <div className="xl:w-[30%] space-y-3">
                      <div className="h-5 bg-slate-200 rounded w-2/3"></div>
                      <div className="h-4 bg-slate-100 rounded w-1/2"></div>
                      <div className="h-14 bg-slate-100 rounded-xl"></div>
                    </div>
                    <div className="xl:w-[36%] h-32 bg-slate-100 rounded-xl"></div>
                    <div className="xl:w-[34%] h-32 bg-slate-100 rounded-xl"></div>
                  </div>
                ))}
              </div>
            )}

            {/* Empty State */}
            {!isLoadingSubmissions && !submissionsError && filteredSubmissions.length === 0 && (
              <div className="bg-white rounded-xl p-12 text-center border border-slate-200 shadow-sm flex flex-col items-center">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${
                    submissions.length === 0 && gradedList.length > 0
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <span className="material-symbols-outlined text-[30px]">
                    {submissions.length === 0 && gradedList.length > 0 ? "task_alt" : "inbox"}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {submissions.length === 0 && gradedList.length > 0
                    ? "Đã chấm xong toàn bộ bài kiểm tra!"
                    : submissions.length === 0
                    ? "Không có sinh viên nào trong danh sách"
                    : "Không tìm thấy sinh viên phù hợp bộ lọc"}
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  {submissions.length === 0 && gradedList.length > 0
                    ? `Tất cả ${gradedList.length} bài đã chấm của kỳ thi này đã được chuyển sang mục Lịch sử bài đã chấm.`
                    : submissions.length === 0
                    ? "Lớp học của kỳ thi này hiện chưa có sinh viên hoặc chưa có kỳ thi nào được chọn."
                    : "Thử thay đổi tab trạng thái hoặc từ khóa tìm kiếm."}
                </p>
                {submissions.length === 0 && gradedList.length > 0 && (
                  <Link
                    href="/pages/teacher/dashboard/exam/historyGradedExam"
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 text-white hover:bg-blue-950 text-xs font-semibold transition-all"
                  >
                    <span className="material-symbols-outlined text-[16px]">fact_check</span>
                    <span>Xem Lịch sử bài đã chấm</span>
                  </Link>
                )}
              </div>
            )}

            {/* Submissions List */}
            {!isLoadingSubmissions && !submissionsError && filteredSubmissions.length > 0 && (
              <div className="flex flex-col gap-4">
                {filteredSubmissions.map((item) => {
                  const isSubmitted = item.statusSubmission === "SUBMITTED";
                  const isJoined = item.statusJoin === "JOIN";
                  const isSaving = item.historyId ? savingId === item.historyId : false;
                  const draft = item.historyId
                    ? drafts[item.historyId] || { score: "", feedback: "" }
                    : { score: "", feedback: "" };

                  const aiInfo = renderAiBadge(item.statusFlag, item.reportId, isSubmitted);
                  const isHighRisk = aiInfo.level === "high";

                  return (
                    <div
                      key={item.studentId}
                      className={`bg-white rounded-xl p-6 shadow-sm border border-slate-200 hover:shadow-md transition-all flex flex-col xl:flex-row gap-6 items-stretch ${
                        isHighRisk ? "ring-2 ring-red-500/50 relative" : ""
                      }`}
                    >
                      {isHighRisk && (
                        <div className="absolute -top-3 left-6 px-3 py-0.5 rounded-full bg-red-600 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1 shadow-sm">
                          <span className="material-symbols-outlined text-[14px]">warning</span>
                          <span>Cảnh Báo AI: FLAGGED</span>
                        </div>
                      )}

                      {/* Left: Student Info */}
                      <div
                        className={`xl:w-[30%] flex flex-col justify-between border-b xl:border-b-0 xl:border-r border-slate-200 pb-4 xl:pb-0 xl:pr-5 ${
                          isHighRisk ? "pt-2 xl:pt-0" : ""
                        }`}
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold text-sm flex-shrink-0 ${
                                isHighRisk
                                  ? "bg-red-100 text-red-700"
                                  : isSubmitted
                                  ? "bg-blue-100 text-blue-900"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {getInitials(item.fullName)}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-base text-slate-900 font-bold truncate">
                                  {item.fullName}
                                </span>
                                <span className="text-xs text-slate-600 px-1.5 py-0.5 rounded bg-slate-100 font-mono font-semibold">
                                  {item.studentCode}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 mt-1.5 text-xs">
                                {isSubmitted ? (
                                  <>
                                    <span className="material-symbols-outlined text-[16px] text-emerald-600">
                                      check_circle
                                    </span>
                                    <span className="text-emerald-700 font-semibold">Đã nộp bài</span>
                                  </>
                                ) : isJoined ? (
                                  <>
                                    <span className="material-symbols-outlined text-[16px] text-amber-600">
                                      pending
                                    </span>
                                    <span className="text-amber-700 font-semibold">
                                      Đã vào thi • Chưa nộp
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span className="material-symbols-outlined text-[16px] text-slate-400">
                                      person_off
                                    </span>
                                    <span className="text-slate-500 font-medium">Chưa vào phòng thi</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 mt-4 p-3 rounded-xl bg-slate-50 text-xs">
                            <div>
                              <span className="text-slate-500 block">Vào phòng thi:</span>
                              <span className="font-semibold text-slate-900">
                                {formatDateTime(item.joinAt)}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Nộp bài lúc:</span>
                              <span className="font-semibold text-slate-900">
                                {formatDateTime(item.submissionAt)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Middle: AI Report Summary */}
                      <div
                        className={`xl:w-[34%] rounded-xl p-4 flex flex-col justify-between ${
                          isHighRisk
                            ? "bg-red-50/70 border border-red-100"
                            : "bg-slate-50 border border-slate-100"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200/70">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`material-symbols-outlined text-[18px] ${
                                  isHighRisk ? "text-red-600" : "text-blue-900"
                                }`}
                              >
                                {isHighRisk ? "gavel" : "verified_user"}
                              </span>
                              <span
                                className={`text-xs font-bold uppercase tracking-wider ${
                                  isHighRisk ? "text-red-600" : "text-blue-900"
                                }`}
                              >
                                Trạng Thái AI Check
                              </span>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold flex items-center gap-1.5 ${aiInfo.badgeClass}`}
                            >
                              <span className={`w-2 h-2 rounded-full ${aiInfo.dotClass}`}></span>
                              {aiInfo.label}
                            </span>
                          </div>

                          <p
                            className={`text-xs leading-relaxed mt-2 ${
                              isHighRisk ? "text-red-800" : "text-slate-600"
                            }`}
                          >
                            {aiInfo.desc}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between gap-2">
                          {isSubmitted && item.historyId ? (
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(item)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                isHighRisk
                                  ? "bg-red-600 text-white hover:bg-red-700"
                                  : "bg-white text-blue-900 border border-blue-200 hover:bg-blue-50"
                              }`}
                            >
                              <span className="material-symbols-outlined text-[16px]">visibility</span>
                              <span>Xem bài làm &amp; Chi tiết AI</span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Chưa có bài làm</span>
                          )}
                          {item.gradeAt && (
                            <span className="text-[11px] text-slate-500">
                              Chấm lúc: {formatDateTime(item.gradeAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Right: Grading & Feedback */}
                      <div className="xl:w-[36%] flex flex-col justify-between bg-white">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-slate-500 uppercase font-semibold">
                              Chấm Điểm &amp; Nhận Xét
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                isSubmitted
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {isSubmitted ? "Chờ chấm" : "Không thể chấm"}
                            </span>
                          </div>

                          {!isSubmitted || !item.historyId ? (
                            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-500 flex items-center gap-2">
                              <span className="material-symbols-outlined text-[18px] text-slate-400">
                                block
                              </span>
                              <span>Sinh viên chưa nộp bài kiểm tra nên chưa thể chấm điểm.</span>
                            </div>
                          ) : (
                            <>
                              <div className="bg-slate-50 p-3 rounded-xl flex items-center justify-between gap-3 border border-slate-200/70">
                                <div className="flex-1">
                                  <label className="text-slate-500 text-xs block font-semibold">
                                    Cho điểm (0 – 10):
                                  </label>
                                  <div className="flex items-center gap-2 mt-1">
                                    <input
                                      className={`w-24 px-3 py-1.5 rounded-lg bg-white font-mono text-lg font-bold border border-slate-200 focus:outline-none focus:ring-2 ${
                                        isHighRisk
                                          ? "text-red-600 focus:ring-red-500"
                                          : "text-blue-900 focus:ring-blue-900"
                                      }`}
                                      max={10}
                                      min={0}
                                      placeholder="8.5"
                                      step={0.25}
                                      type="number"
                                      value={draft.score}
                                      disabled={isSaving}
                                      onChange={(e) =>
                                        updateDraft(item.historyId!, "score", e.target.value)
                                      }
                                    />
                                    <span className="text-slate-500 text-base font-semibold">/ 10</span>
                                  </div>
                                </div>
                                <button
                                  className="px-3.5 py-2 rounded-xl bg-blue-900 text-white hover:bg-blue-950 text-xs font-bold transition-all shadow-xs flex items-center gap-1 disabled:opacity-60 cursor-pointer"
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleSaveGrade(item)}
                                >
                                  <span
                                    className={`material-symbols-outlined text-[16px] ${
                                      isSaving ? "animate-spin" : ""
                                    }`}
                                  >
                                    {isSaving ? "progress_activity" : "save"}
                                  </span>
                                  <span>Lưu điểm</span>
                                </button>
                              </div>

                              <div className="mt-3">
                                <label className="text-xs text-slate-500 block mb-1 font-semibold">
                                  Nhận xét của giảng viên <span className="text-red-500">*</span>:
                                </label>
                                <textarea
                                  className="w-full bg-slate-50 p-2.5 rounded-xl text-slate-900 text-xs border border-slate-200 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-900/20 transition-all resize-none placeholder:text-slate-400"
                                  placeholder="Nhập nhận xét bắt buộc cho sinh viên..."
                                  rows={3}
                                  value={draft.feedback}
                                  disabled={isSaving}
                                  onChange={(e) =>
                                    updateDraft(item.historyId!, "feedback", e.target.value)
                                  }
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Footer Summary */}
            {!isLoadingSubmissions && !submissionsError && submissions.length > 0 && (
              <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 mt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-slate-500 text-sm">
                  Hiển thị{" "}
                  <span className="font-semibold text-slate-900">{filteredSubmissions.length}</span>{" "}
                  trên tổng số{" "}
                  <span className="font-semibold text-slate-900">{submissions.length}</span> sinh viên
                  của lớp
                </div>
                <div className="text-xs text-slate-400">
                  Dữ liệu đồng bộ trực tiếp từ hệ thống AICheck
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Detail AI Report & Stylometry Modal */}
      {detailTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={handleCloseDetail}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-900 flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {getInitials(detailTarget.fullName)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900 truncate">
                      {detailTarget.fullName}
                    </h2>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 font-mono font-semibold">
                      {detailTarget.studentCode}
                    </span>
                    {(() => {
                      const badge = renderAiBadge(
                        detailData?.statusFlag ?? detailTarget.statusFlag,
                        detailData?.reportId ?? detailTarget.reportId,
                        true
                      );
                      return (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${badge.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${badge.dotClass}`}></span>
                          {badge.label}
                        </span>
                      );
                    })()}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Chi tiết bài làm sinh viên, Báo cáo AI (ReportAI) &amp; Đặc trưng văn phong (Stylometry)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
                title="Đóng"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {isLoadingDetail && (
                <div className="space-y-4 animate-pulse">
                  <div className="h-28 bg-slate-100 rounded-xl"></div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="h-24 bg-slate-100 rounded-xl"></div>
                    <div className="h-24 bg-slate-100 rounded-xl"></div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="h-28 bg-slate-100 rounded-xl"></div>
                    <div className="h-28 bg-slate-100 rounded-xl"></div>
                  </div>
                </div>
              )}

              {!isLoadingDetail && detailError && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="material-symbols-outlined text-red-600">error</span>
                    <span>{detailError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(detailTarget)}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                  >
                    Thử lại
                  </button>
                </div>
              )}

              {!isLoadingDetail && !detailError && detailData && (
                <>
                  {/* 1. Student Answer Content */}
                  <section>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-blue-900">
                          article
                        </span>
                        <span>Nội dung bài làm sinh viên</span>
                      </h3>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-900">
                        {detailData.wordCount ?? 0} từ
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap max-h-56 overflow-y-auto">
                      {detailData.content?.trim() || "Bài làm không có nội dung."}
                    </div>
                  </section>

                  {/* 2. ReportAI (Perplexity & Burstiness) */}
                  <section>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2">
                      <span className="material-symbols-outlined text-[16px] text-blue-900">
                        smart_toy
                      </span>
                      <span>Báo cáo AI (ReportAI)</span>
                    </h3>

                    {!detailData.reportId ? (
                      <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-center gap-2">
                        <span className="material-symbols-outlined text-sky-600 animate-spin text-[18px]">
                          progress_activity
                        </span>
                        <span>
                          Bài làm đang được AI Worker phân tích. Vui lòng thử tải lại sau ít giây.
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                            <span className="material-symbols-outlined text-[16px] text-indigo-600">
                              psychology
                            </span>
                            <span>Perplexity (Độ khó đoán từ ngữ)</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {detailData.perplexity || "Chưa có nhận xét."}
                          </p>
                        </div>

                        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                            <span className="material-symbols-outlined text-[16px] text-indigo-600">
                              graphic_eq
                            </span>
                            <span>Burstiness (Độ biến thiên nhịp điệu câu)</span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed">
                            {detailData.burstiness || "Chưa có nhận xét."}
                          </p>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* 3. Stylometry Breakdown */}
                  {detailData.stylometryId && (
                    <section>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 mb-2">
                        <span className="material-symbols-outlined text-[16px] text-blue-900">
                          fingerprint
                        </span>
                        <span>Phân tích văn phong (Stylometry)</span>
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {[
                          {
                            key: "vocabulary",
                            title: "Vốn từ (Vocabulary)",
                            icon: "menu_book",
                            raw: detailData.vocabulary,
                          },
                          {
                            key: "grammar",
                            title: "Ngữ pháp (Grammar)",
                            icon: "spellcheck",
                            raw: detailData.grammar,
                          },
                          {
                            key: "mistake",
                            title: "Lỗi đặc trưng (Mistake)",
                            icon: "rule",
                            raw: detailData.mistake,
                          },
                          {
                            key: "express",
                            title: "Phong cách diễn đạt (Express)",
                            icon: "edit_note",
                            raw: detailData.express,
                          },
                        ].map((section) => {
                          const parsed = parseStylometryField(section.raw);
                          return (
                            <div
                              key={section.key}
                              className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col gap-2"
                            >
                              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                <span className="material-symbols-outlined text-[16px] text-blue-900">
                                  {section.icon}
                                </span>
                                <span>{section.title}</span>
                              </div>
                              <p className="text-xs text-slate-700 leading-relaxed">
                                {parsed.comment}
                              </p>
                              {parsed.evidence.length > 0 && (
                                <div className="pt-2 border-t border-slate-200/70">
                                  <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                                    Dẫn chứng trong bài:
                                  </span>
                                  <ul className="space-y-1">
                                    {parsed.evidence.map((ev, idx) => (
                                      <li
                                        key={idx}
                                        className="text-[11px] text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 italic"
                                      >
                                        &ldquo;{ev}&rdquo;
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => detailTarget && handleOpenDetail(detailTarget)}
                disabled={isLoadingDetail}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span
                  className={`material-symbols-outlined text-[16px] ${
                    isLoadingDetail ? "animate-spin" : ""
                  }`}
                >
                  refresh
                </span>
                <span>Tải lại</span>
              </button>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="px-4 py-2 rounded-xl bg-blue-900 text-white hover:bg-blue-950 text-xs font-bold cursor-pointer"
              >
                Đóng
              </button>
            </div>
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

export default function ExamSubmissionsDashboard() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-sm">
          Đang tải trang nhận bài kiểm tra...
        </div>
      }
    >
      <ReceiveExamContent />
    </Suspense>
  );
}
