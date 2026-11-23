"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    HistoryCreateExamResponse,
    getHistoryCreateExam,
    updateStatusExam,
} from "@/app/services/teacherService";

const EXAM_TYPE_MAP: Record<string, { label: string; badgeClass: string }> = {
    EXAM: {
        label: "Bài thi tự luận",
        badgeClass: "bg-[#dce1ff] text-[#00164e]",
    },
    QUIZ: {
        label: "Kiểm tra nhanh",
        badgeClass: "bg-[#e0f2fe] text-[#0369a1]",
    },
    HOMEWORK: {
        label: "Bài tập về nhà",
        badgeClass: "bg-[#fef3c7] text-[#92400e]",
    },
};

export type ExamStatusType = "OPEN" | "PREPARE" | "CLOSED";

const normalizeStatus = (status?: string): ExamStatusType => {
    const s = (status || "").toUpperCase();
    if (s === "OPEN") return "OPEN";
    if (s === "PREPARE" || s === "UPCOMING") return "PREPARE";
    if (s === "CLOSED" || s === "FINISHED") return "CLOSED";
    return "PREPARE";
};

const STATUS_TOGGLE_OPTIONS: Array<{
    value: ExamStatusType;
    label: string;
    icon: string;
    activeClass: string;
    ping?: boolean;
}> = [
    {
        value: "OPEN",
        label: "Đang mở",
        icon: "play_circle",
        activeClass: "bg-[#004a31] text-[#6ffbbe] shadow-sm font-bold ring-1 ring-[#4edea3]/40",
        ping: true,
    },
    {
        value: "PREPARE",
        label: "Chuẩn bị",
        icon: "schedule",
        activeClass: "bg-[#0284c7] text-white shadow-sm font-bold ring-1 ring-sky-300/40",
    },
    {
        value: "CLOSED",
        label: "Đóng bài",
        icon: "lock",
        activeClass: "bg-[#475569] text-white shadow-sm font-bold ring-1 ring-slate-400/40",
    },
];

const formatDateTimeDisplay = (value?: string | null) => {
    if (!value) return "---";
    const d = new Date(value);
    if (isNaN(d.getTime())) return value;
    const pad = (n: number) => String(n).padStart(2, "0");
    const date = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    return `${time} • ${date}`;
};

const getDurationMinutes = (startAt?: string, endAt?: string) => {
    if (!startAt || !endAt) return null;
    const s = new Date(startAt).getTime();
    const e = new Date(endAt).getTime();
    if (isNaN(s) || isNaN(e) || e <= s) return null;
    const minutes = Math.round((e - s) / (60 * 1000));
    return minutes;
};

export default function ExamHistoryPage() {
    const [exams, setExams] = useState<HistoryCreateExamResponse[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Search & Filter state
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");

    // Copy indicator feedback
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    // Trạng thái cập nhật status exam
    const [updatingExamId, setUpdatingExamId] = useState<string | null>(null);
    const [actionToast, setActionToast] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    // Tự động đóng thông báo sau 3.5 giây
    useEffect(() => {
        if (!actionToast) return;
        const timer = setTimeout(() => {
            setActionToast(null);
        }, 3500);
        return () => clearTimeout(timer);
    }, [actionToast]);

    const handleUpdateStatus = async (
        examId: string,
        targetStatus: ExamStatusType
    ) => {
        const currentExam = exams.find((e) => e.examId === examId);
        if (!currentExam) return;

        const currentNormalized = normalizeStatus(currentExam.status);
        if (currentNormalized === targetStatus) return;

        if (updatingExamId) return; // Tránh bấm nhiều lần liên tiếp khi đang gọi API

        const oldStatus = currentExam.status;
        setUpdatingExamId(examId);

        // Cập nhật UI ngay lập tức (Optimistic Update)
        setExams((prev) =>
            prev.map((item) =>
                item.examId === examId ? { ...item, status: targetStatus } : item
            )
        );

        const statusLabelMap: Record<ExamStatusType, string> = {
            OPEN: "Đang mở (OPEN)",
            PREPARE: "Chuẩn bị (PREPARE)",
            CLOSED: "Đóng bài (CLOSED)",
        };

        try {
            const response = await updateStatusExam(examId, { status: targetStatus });
            setActionToast({
                type: "success",
                message:
                    response.message ||
                    `Đã chuyển trạng thái sang "${statusLabelMap[targetStatus]}" thành công!`,
            });
        } catch (err: unknown) {
            console.error("Lỗi cập nhật trạng thái bài kiểm tra:", err);
            // Rollback lại trạng thái cũ nếu API báo lỗi
            setExams((prev) =>
                prev.map((item) =>
                    item.examId === examId ? { ...item, status: oldStatus } : item
                )
            );
            setActionToast({
                type: "error",
                message:
                    err instanceof Error
                        ? err.message
                        : "Không thể cập nhật trạng thái bài kiểm tra. Vui lòng thử lại!",
            });
        } finally {
            setUpdatingExamId(null);
        }
    };

    const fetchExams = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const data = await getHistoryCreateExam();
            setExams(Array.isArray(data) ? data : []);
        } catch (err: unknown) {
            console.error("Lỗi tải lịch sử bài thi:", err);
            setError(
                err instanceof Error
                    ? err.message
                    : "Không thể kết nối đến máy chủ. Vui lòng thử lại sau."
            );
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchExams();
    }, [fetchExams]);

    const handleCopy = (text: string, key: string) => {
        if (!navigator.clipboard) return;
        navigator.clipboard.writeText(text);
        setCopiedKey(key);
        setTimeout(() => {
            setCopiedKey((prev) => (prev === key ? null : prev));
        }, 2000);
    };

    // Metrics Overview
    const metrics = useMemo(() => {
        const total = exams.length;
        const open = exams.filter(
            (e) => (e.status || "").toUpperCase() === "OPEN"
        ).length;
        const prepare = exams.filter(
            (e) =>
                (e.status || "").toUpperCase() === "PREPARE" ||
                (e.status || "").toUpperCase() === "UPCOMING"
        ).length;
        const closed = exams.filter(
            (e) =>
                (e.status || "").toUpperCase() === "CLOSED" ||
                (e.status || "").toUpperCase() === "FINISHED"
        ).length;
        return { total, open, prepare, closed };
    }, [exams]);

    // Filtered Exams
    const filteredExams = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return exams.filter((item) => {
            // Match Status Filter
            const s = (item.status || "").toUpperCase();
            if (statusFilter !== "all") {
                if (statusFilter === "OPEN" && s !== "OPEN") return false;
                if (
                    statusFilter === "PREPARE" &&
                    s !== "PREPARE" &&
                    s !== "UPCOMING"
                )
                    return false;
                if (
                    statusFilter === "CLOSED" &&
                    s !== "CLOSED" &&
                    s !== "FINISHED"
                )
                    return false;
            }

            // Match Search
            if (!q) return true;
            return (
                (item.title && item.title.toLowerCase().includes(q)) ||
                (item.content && item.content.toLowerCase().includes(q)) ||
                (item.subjectCode && item.subjectCode.toLowerCase().includes(q)) ||
                (item.passcode && item.passcode.toLowerCase().includes(q)) ||
                (item.examId && item.examId.toLowerCase().includes(q)) ||
                (item.createdBy && item.createdBy.toLowerCase().includes(q)) ||
                (item.type && item.type.toLowerCase().includes(q))
            );
        });
    }, [exams, searchQuery, statusFilter]);

    const renderStatusBadge = (status?: string) => {
        const s = (status || "").toUpperCase();
        if (s === "OPEN") {
            return (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#004a31] text-[#6ffbbe] text-xs font-bold tracking-tight shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-[#4edea3] animate-ping"></span>
                    <span>Đang diễn ra • Đang mở</span>
                </div>
            );
        }
        if (s === "PREPARE" || s === "UPCOMING") {
            return (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0284c7] text-[#e0f2fe] text-xs font-semibold">
                    <span className="material-symbols-outlined text-[14px]">schedule</span>
                    <span>Chờ mở ca thi</span>
                </div>
            );
        }
        if (s === "CLOSED" || s === "FINISHED") {
            return (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#515f74] text-white text-xs font-semibold">
                    <span className="material-symbols-outlined text-[14px]">lock</span>
                    <span>Đã kết thúc</span>
                </div>
            );
        }
        return (
            <div className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#e5eeff] text-[#515f74] text-xs font-semibold">
                <span>{status || "Chưa xác định"}</span>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] antialiased">
            <div className="flex flex-col min-h-screen">
                <main className="flex-1 pt-2 w-full px-6 bg-[#f8f9ff] pb-6">
                    <div className="flex flex-col w-full pt-4 max-w-7xl mx-auto">
                        {/* Top Hero / Banner Overview */}
                        <section className="relative w-full rounded-2xl bg-white p-6 mb-6 shadow-sm overflow-hidden border border-slate-100">
                            <div className="absolute -right-20 -top-24 w-96 h-96 rounded-full bg-[#dce1ff]/30 blur-3xl pointer-events-none"></div>
                            <div className="absolute right-64 -bottom-20 w-80 h-80 rounded-full bg-[#6ffbbe]/20 blur-2xl pointer-events-none"></div>

                            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                                <div className="flex flex-col max-w-2xl">
                                    {/* Breadcrumbs */}
                                    <nav
                                        aria-label="Breadcrumb"
                                        className="flex items-center gap-1 text-[#515f74] text-xs font-semibold mb-1"
                                    >
                                        <Link
                                            className="hover:text-[#00236f] transition-colors flex items-center gap-1"
                                            href="/pages/teacher/dashboard"
                                        >
                                            <span className="material-symbols-outlined text-[15px]">home</span> Trang chủ
                                        </Link>
                                        <span className="text-[#c5c5d3]">/</span>
                                        <span className="text-[#515f74]">Quản lý bài thi</span>
                                        <span className="text-[#c5c5d3]">/</span>
                                        <span className="text-[#00236f] font-semibold">Lịch sử bài thi</span>
                                    </nav>

                                    <h1 className="font-['Plus_Jakarta_Sans'] text-2xl lg:text-3xl font-bold text-[#00236f] tracking-tight">
                                        Lịch Sử Bài Thi Đã Tạo
                                    </h1>
                                    <p className="text-sm lg:text-base text-[#515f74] mt-1">
                                        Danh sách các đề thi, ca thi tự luận do bạn khởi tạo. Dữ liệu thời gian thực được đồng bộ trực tiếp từ hệ thống khảo thí.
                                    </p>
                                </div>

                                {/* Academic Metrics Pill */}
                                <div className="flex flex-wrap items-center gap-4">
                                    <div className="flex items-center gap-4 bg-[#eff4ff] px-5 py-3 rounded-xl border border-blue-100">
                                        <div className="flex flex-col">
                                            <span className="text-xs text-[#515f74] uppercase font-semibold">
                                                Tổng bài đã tạo
                                            </span>
                                            <div className="flex items-center gap-1 mt-0.5">
                                                <span className="font-['Plus_Jakarta_Sans'] text-xl text-[#00236f] font-bold">
                                                    {isLoading ? "--" : String(metrics.total).padStart(2, "0")}
                                                </span>
                                                <span className="text-xs text-[#515f74]">đề thi</span>
                                            </div>
                                        </div>
                                        <div className="w-px h-8 bg-[#d3e4fe]"></div>
                                        <div className="flex flex-col">
                                            <span className="text-xs text-[#515f74] uppercase font-semibold">
                                                Đang mở ca
                                            </span>
                                            <div className="flex items-center gap-1 mt-0.5">
                                                <span className="w-2.5 h-2.5 rounded-full bg-[#4edea3] animate-ping"></span>
                                                <span className="font-['Plus_Jakarta_Sans'] text-xl text-[#004a31] font-bold">
                                                    {isLoading ? "--" : String(metrics.open).padStart(2, "0")}
                                                </span>
                                                <span className="text-xs text-[#515f74]">ca thi</span>
                                            </div>
                                        </div>
                                        <div className="w-px h-8 bg-[#d3e4fe]"></div>
                                        <div className="flex flex-col">
                                            <span className="text-xs text-[#515f74] uppercase font-semibold">
                                                Chờ mở
                                            </span>
                                            <span className="font-['Plus_Jakarta_Sans'] text-xl text-[#0284c7] font-bold mt-0.5">
                                                {isLoading ? "--" : String(metrics.prepare).padStart(2, "0")}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Action Button: Create New */}
                                    <Link
                                        href="/pages/teacher/dashboard/exam/createExam"
                                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#00236f] text-white hover:bg-[#1e3a8a] text-sm font-semibold shadow-sm transition-all shadow-blue-900/10 hover:shadow-md"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">add_circle</span>
                                        <span>Tạo đề thi mới</span>
                                    </Link>
                                </div>
                            </div>
                        </section>

                        {/* Control & Filter Toolbar Strip */}
                        <section className="w-full bg-white rounded-xl p-4 shadow-sm mb-6 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 border border-slate-100">
                            {/* Search Bar */}
                            <div className="relative flex-1 min-w-[280px]">
                                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#515f74] text-[20px] pointer-events-none">
                                    search
                                </span>
                                <input
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#eff4ff] text-[#0b1c30] placeholder:text-[#757682] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#00236f] transition-all"
                                    placeholder="Tìm theo tiêu đề, nội dung câu hỏi, mã môn, passcode hoặc mã đề..."
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery("")}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#757682] hover:text-[#0b1c30]"
                                    >
                                        <span className="material-symbols-outlined text-[16px]">close</span>
                                    </button>
                                )}
                            </div>

                            {/* Filter Group */}
                            <div className="flex flex-wrap items-center gap-2">
                                {/* Status Quick Filters */}
                                <div className="flex items-center gap-1 bg-[#eff4ff] p-1 rounded-xl text-xs font-semibold">
                                    <button
                                        className={`px-3 py-1.5 rounded-lg transition-colors ${
                                            statusFilter === "all"
                                                ? "bg-white text-[#00236f] font-bold shadow-sm"
                                                : "text-[#515f74] hover:text-[#0b1c30]"
                                        }`}
                                        type="button"
                                        onClick={() => setStatusFilter("all")}
                                    >
                                        Tất cả ({metrics.total})
                                    </button>
                                    <button
                                        className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 ${
                                            statusFilter === "OPEN"
                                                ? "bg-white text-[#004a31] font-bold shadow-sm"
                                                : "text-[#515f74] hover:text-[#0b1c30]"
                                        }`}
                                        type="button"
                                        onClick={() => setStatusFilter("OPEN")}
                                    >
                                        <span className="w-2 h-2 rounded-full bg-[#4edea3]"></span>
                                        Đang mở ({metrics.open})
                                    </button>
                                    <button
                                        className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 ${
                                            statusFilter === "PREPARE"
                                                ? "bg-white text-[#0284c7] font-bold shadow-sm"
                                                : "text-[#515f74] hover:text-[#0b1c30]"
                                        }`}
                                        type="button"
                                        onClick={() => setStatusFilter("PREPARE")}
                                    >
                                        Chuẩn bị ({metrics.prepare})
                                    </button>
                                    <button
                                        className={`px-3 py-1.5 rounded-lg transition-colors ${
                                            statusFilter === "CLOSED"
                                                ? "bg-white text-[#515f74] font-bold shadow-sm"
                                                : "text-[#515f74] hover:text-[#0b1c30]"
                                        }`}
                                        type="button"
                                        onClick={() => setStatusFilter("CLOSED")}
                                    >
                                        Đóng bài ({metrics.closed})
                                    </button>
                                </div>

                                {/* Refresh Button */}
                                <button
                                    onClick={fetchExams}
                                    disabled={isLoading}
                                    className="flex items-center justify-center h-10 px-3 rounded-xl bg-[#eff4ff] text-[#515f74] hover:text-[#00236f] hover:bg-[#e5eeff] transition-colors disabled:opacity-50"
                                    title="Tải lại danh sách"
                                    type="button"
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

                        {/* Error Alert */}
                        {error && (
                            <div className="w-full mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start justify-between gap-3">
                                <div className="flex items-start gap-2">
                                    <span className="material-symbols-outlined text-[20px] text-red-600 mt-0.5">
                                        error
                                    </span>
                                    <div className="flex flex-col">
                                        <span className="font-semibold text-sm">
                                            Không thể tải lịch sử bài thi
                                        </span>
                                        <span className="text-xs text-red-700 mt-0.5">
                                            {error}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={fetchExams}
                                    className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors"
                                >
                                    Thử lại
                                </button>
                            </div>
                        )}

                        {/* Loading Skeletons */}
                        {isLoading && (
                            <div className="flex flex-col gap-5">
                                {[1, 2, 3].map((i) => (
                                    <div
                                        key={i}
                                        className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 animate-pulse flex flex-col gap-4"
                                    >
                                        <div className="flex justify-between items-start gap-4">
                                            <div className="flex flex-col gap-2 w-3/4">
                                                <div className="flex gap-2">
                                                    <div className="w-24 h-5 bg-slate-200 rounded-full"></div>
                                                    <div className="w-32 h-5 bg-slate-200 rounded-full"></div>
                                                    <div className="w-28 h-5 bg-slate-200 rounded-full"></div>
                                                </div>
                                                <div className="w-2/3 h-7 bg-slate-200 rounded-lg mt-1"></div>
                                                <div className="w-1/2 h-4 bg-slate-200 rounded"></div>
                                            </div>
                                            <div className="w-32 h-8 bg-slate-200 rounded-full"></div>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                                            <div className="h-16 bg-slate-100 rounded-xl"></div>
                                            <div className="h-16 bg-slate-100 rounded-xl"></div>
                                            <div className="h-16 bg-slate-100 rounded-xl"></div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Empty State */}
                        {!isLoading && !error && filteredExams.length === 0 && (
                            <div className="w-full bg-white rounded-2xl p-12 text-center border border-slate-100 shadow-sm flex flex-col items-center justify-center my-4">
                                <div className="w-16 h-16 rounded-2xl bg-[#eff4ff] text-[#00236f] flex items-center justify-center mb-4">
                                    <span className="material-symbols-outlined text-[36px]">
                                        history_edu
                                    </span>
                                </div>
                                <h3 className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#0b1c30]">
                                    {exams.length === 0
                                        ? "Chưa có bài thi nào được tạo"
                                        : "Không tìm thấy bài thi phù hợp"}
                                </h3>
                                <p className="text-sm text-[#515f74] max-w-md mt-1 mb-6">
                                    {exams.length === 0
                                        ? "Bạn chưa khởi tạo bài thi hoặc ca thi nào trên hệ thống. Hãy tạo đề thi đầu tiên ngay bây giờ!"
                                        : "Không có đề thi nào khớp với điều kiện tìm kiếm và bộ lọc hiện tại. Hãy thử từ khóa khác."}
                                </p>
                                {exams.length === 0 ? (
                                    <Link
                                        href="/pages/teacher/dashboard/exam/createExam"
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00236f] text-white hover:bg-[#1e3a8a] text-sm font-semibold transition-all shadow-sm"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">add</span>
                                        <span>Bắt đầu tạo bài thi</span>
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearchQuery("");
                                            setStatusFilter("all");
                                        }}
                                        className="px-4 py-2 rounded-xl bg-[#eff4ff] text-[#00236f] text-sm font-semibold hover:bg-[#e5eeff] transition-colors"
                                    >
                                        Đặt lại bộ lọc
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Examination Cards Flow */}
                        {!isLoading && !error && filteredExams.length > 0 && (
                            <div className="flex flex-col gap-5 pb-2">
                                {filteredExams.map((exam) => {
                                    const typeInfo = EXAM_TYPE_MAP[
                                        (exam.type || "").toUpperCase()
                                    ] || {
                                        label: exam.type || "Tự luận",
                                        badgeClass: "bg-[#e5eeff] text-[#515f74]",
                                    };

                                    const duration = getDurationMinutes(
                                        exam.startAt,
                                        exam.endAt
                                    );

                                    const isPasscodeCopied =
                                        copiedKey === `passcode-${exam.examId}`;
                                    const isExamIdCopied =
                                        copiedKey === `examId-${exam.examId}`;

                                    return (
                                        <article
                                            key={exam.examId}
                                            className="relative bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4 overflow-hidden border border-slate-100"
                                        >
                                            {/* Top accent line */}
                                            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#00236f] via-[#4edea3] to-[#1e3a8a]"></div>

                                            {/* Header of Card */}
                                            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pt-1">
                                                <div className="flex flex-col flex-1">
                                                    {/* Badges Strip */}
                                                    <div className="flex flex-wrap items-center gap-2 mb-2">
                                                        {exam.subjectCode && (
                                                            <span className="px-2.5 py-0.5 rounded-full bg-[#eff4ff] text-[#00236f] text-xs font-bold tracking-wide border border-blue-100">
                                                                Môn: {exam.subjectCode}
                                                            </span>
                                                        )}
                                                        <span
                                                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${typeInfo.badgeClass}`}
                                                        >
                                                            {typeInfo.label}
                                                        </span>
                                                        {exam.passcode && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleCopy(
                                                                        exam.passcode,
                                                                        `passcode-${exam.examId}`
                                                                    )
                                                                }
                                                                title="Bấm để sao chép mã passcode"
                                                                className="px-2.5 py-0.5 rounded-full bg-[#e5eeff] hover:bg-[#dce9ff] text-[#0b1c30] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer group"
                                                            >
                                                                <span className="material-symbols-outlined text-[13px] text-[#515f74]">
                                                                    lock
                                                                </span>
                                                                <span>Passcode:</span>
                                                                <code className="font-bold text-[#00236f] group-hover:underline">
                                                                    {exam.passcode}
                                                                </code>
                                                                <span className="material-symbols-outlined text-[13px] text-[#515f74]">
                                                                    {isPasscodeCopied
                                                                        ? "check"
                                                                        : "content_copy"}
                                                                </span>
                                                                {isPasscodeCopied && (
                                                                    <span className="text-[10px] text-green-700 font-bold ml-0.5">
                                                                        Đã chép
                                                                    </span>
                                                                )}
                                                            </button>
                                                        )}
                                                    </div>

                                                    {/* Exam Title */}
                                                    <h2 className="font-['Plus_Jakarta_Sans'] text-lg lg:text-xl font-bold text-[#0b1c30] hover:text-[#00236f] transition-colors">
                                                        {exam.title || "Bài kiểm tra chưa đặt tên"}
                                                    </h2>

                                                    {/* Meta Identifiers */}
                                                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#515f74] mt-1.5">
                                                        <div className="flex items-center gap-1">
                                                            <span className="text-[#757682]">Mã đề:</span>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleCopy(
                                                                        exam.examId,
                                                                        `examId-${exam.examId}`
                                                                    )
                                                                }
                                                                title="Bấm để sao chép Exam ID"
                                                                className="font-mono text-[#00236f] font-semibold hover:underline flex items-center gap-0.5"
                                                            >
                                                                <span>{exam.examId}</span>
                                                                <span className="material-symbols-outlined text-[12px]">
                                                                    {isExamIdCopied
                                                                        ? "check"
                                                                        : "content_copy"}
                                                                </span>
                                                            </button>
                                                        </div>

                                                        {exam.questionId && (
                                                            <div className="flex items-center gap-1">
                                                                <span className="text-[#757682]">Câu hỏi ngân hàng:</span>
                                                                <span className="font-mono text-[#515f74]">
                                                                    {exam.questionId.substring(0, 8)}...
                                                                </span>
                                                            </div>
                                                        )}

                                                        {exam.createdBy && (
                                                            <div className="flex items-center gap-1">
                                                                <span className="text-[#757682]">Người tạo:</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleCopy(
                                                                            exam.createdBy,
                                                                            `createdBy-${exam.examId}`
                                                                        )
                                                                    }
                                                                    title="Bấm để sao chép mã người tạo"
                                                                    className="font-mono text-[#515f74] hover:text-[#00236f] flex items-center gap-0.5"
                                                                >
                                                                    <span>{exam.createdBy.substring(0, 8)}...</span>
                                                                    <span className="material-symbols-outlined text-[12px]">
                                                                        {copiedKey === `createdBy-${exam.examId}`
                                                                            ? "check"
                                                                            : "content_copy"}
                                                                    </span>
                                                                </button>
                                                            </div>
                                                        )}

                                                        {exam.createdAt && (
                                                            <div className="flex items-center gap-1">
                                                                <span className="material-symbols-outlined text-[14px] text-[#757682]">
                                                                    event_available
                                                                </span>
                                                                <span>
                                                                    Tạo: {formatDateTimeDisplay(exam.createdAt)}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Nút gạt 3 trạng thái ca thi: Đang mở (OPEN), Chuẩn bị (PREPARE), Đóng bài (CLOSED) */}
                                                <div className="flex flex-col items-start lg:items-end gap-1.5 flex-shrink-0">
                                                    <div className="flex items-center gap-1.5 text-xs text-[#515f74]">
                                                        <span className="font-semibold uppercase tracking-wider text-[11px] text-[#757682]">
                                                            Trạng thái:
                                                        </span>
                                                        {updatingExamId === exam.examId && (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00236f] animate-pulse">
                                                                <span className="material-symbols-outlined text-[13px] animate-spin">
                                                                    progress_activity
                                                                </span>
                                                                Đang lưu...
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div
                                                        className="inline-flex items-center p-1 bg-[#eff4ff] rounded-xl border border-blue-100 shadow-xs"
                                                        role="group"
                                                        aria-label="Chuyển trạng thái ca thi"
                                                    >
                                                        {STATUS_TOGGLE_OPTIONS.map((opt) => {
                                                            const isSelected = normalizeStatus(exam.status) === opt.value;
                                                            const isBusy = updatingExamId === exam.examId;

                                                            return (
                                                                <button
                                                                    key={opt.value}
                                                                    type="button"
                                                                    disabled={isBusy}
                                                                    onClick={() => handleUpdateStatus(exam.examId, opt.value)}
                                                                    title={`Chuyển sang ${opt.label} (${opt.value})`}
                                                                    className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all duration-200 select-none ${
                                                                        isSelected
                                                                            ? opt.activeClass
                                                                            : "text-[#515f74] hover:text-[#0b1c30] hover:bg-white/70 font-medium"
                                                                    } ${isBusy ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
                                                                >
                                                                    {isSelected && opt.ping && (
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#4edea3] animate-ping" />
                                                                    )}
                                                                    <span className="material-symbols-outlined text-[15px] leading-none">
                                                                        {opt.icon}
                                                                    </span>
                                                                    <span>{opt.label}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Question Content Box */}
                                            {exam.content && (
                                                <div className="bg-[#eff4ff]/60 border border-blue-100 rounded-xl p-4 flex flex-col gap-1.5 text-sm text-[#0b1c30]">
                                                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#00236f] uppercase tracking-wide">
                                                        <span className="material-symbols-outlined text-[16px]">quiz</span>
                                                        <span>Nội dung câu hỏi:</span>
                                                    </div>
                                                    <p className="text-sm text-[#334155] whitespace-pre-line leading-relaxed">
                                                        {exam.content}
                                                    </p>
                                                </div>
                                            )}

                                            {/* Schedule Info Strip */}
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                                                {/* Start Time */}
                                                <div className="bg-[#eff4ff] rounded-xl p-3.5 flex items-center gap-3 border border-blue-50">
                                                    <div className="w-10 h-10 rounded-lg bg-white text-[#00236f] flex items-center justify-center shadow-xs">
                                                        <span className="material-symbols-outlined text-[20px]">
                                                            play_circle
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] text-[#515f74] uppercase font-semibold">
                                                            Bắt đầu ca thi
                                                        </span>
                                                        <span className="text-sm font-bold text-[#0b1c30] mt-0.5">
                                                            {formatDateTimeDisplay(exam.startAt)}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* End Time */}
                                                <div className="bg-[#eff4ff] rounded-xl p-3.5 flex items-center gap-3 border border-blue-50">
                                                    <div className="w-10 h-10 rounded-lg bg-white text-[#00236f] flex items-center justify-center shadow-xs">
                                                        <span className="material-symbols-outlined text-[20px]">
                                                            stop_circle
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] text-[#515f74] uppercase font-semibold">
                                                            Kết thúc ca thi
                                                        </span>
                                                        <span className="text-sm font-bold text-[#0b1c30] mt-0.5">
                                                            {formatDateTimeDisplay(exam.endAt)}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Duration */}
                                                <div className="bg-[#eff4ff] rounded-xl p-3.5 flex items-center gap-3 border border-blue-50">
                                                    <div className="w-10 h-10 rounded-lg bg-white text-[#00236f] flex items-center justify-center shadow-xs">
                                                        <span className="material-symbols-outlined text-[20px]">
                                                            timer
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="text-[11px] text-[#515f74] uppercase font-semibold">
                                                            Thời lượng làm bài
                                                        </span>
                                                        <span className="text-sm font-bold text-[#00236f] mt-0.5">
                                                            {duration ? `${duration} phút` : "Chưa xác định"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Action Strip */}
                                            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
                                                <div className="flex items-center gap-1.5 text-[#515f74] text-xs">
                                                    <span className="material-symbols-outlined text-[16px] text-green-700">
                                                        verified
                                                    </span>
                                                    <span>
                                                        Khảo thí bảo mật • Tự động lưu bài &amp; Quét AI Check
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <Link
                                                        href={`/pages/teacher/dashboard/exam/receiveExam?examId=${exam.examId}`}
                                                        className="px-5 py-2.5 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-sm font-semibold shadow-xs transition-all flex items-center gap-2"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">
                                                            visibility
                                                        </span>
                                                        <span>Xem danh sách nộp bài</span>
                                                    </Link>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}

                        {/* Footer Pagination & Counter */}
                        {!isLoading && !error && filteredExams.length > 0 && (
                            <section className="w-full bg-white rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 mt-2 border border-slate-100">
                                <span className="text-sm text-[#515f74]">
                                    Hiển thị <strong>{filteredExams.length}</strong> bài thi trong tổng số{" "}
                                    <strong>{exams.length}</strong> bài thi đã tạo
                                </span>
                                <div className="text-xs text-[#757682]">
                                    Cập nhật gần nhất: {new Date().toLocaleTimeString("vi-VN")}
                                </div>
                            </section>
                        )}
                    </div>
                </main>

                {/* Footer */}
                <footer className="w-full bg-white shadow-[0_-1px_6px_rgba(0,0,0,0.03)] py-4 px-6 border-t border-slate-100">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-[#515f74] text-sm max-w-7xl mx-auto">
                        <div>
                            <span>
                                © 2025 AICheck - Hệ Thống Khảo Thí &amp; Giám Sát Trực Tuyến.
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-semibold">
                            <span className="text-[#00236f]">Hội đồng Khảo thí &amp; Đảm bảo chất lượng</span>
                        </div>
                    </div>
                </footer>

                {/* Floating Feedback Toast */}
                {actionToast && (
                    <div
                        className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-semibold transition-all duration-300 ${
                            actionToast.type === "success"
                                ? "bg-[#00236f] text-white border-blue-400/30"
                                : "bg-red-800 text-white border-red-500/40"
                        }`}
                    >
                        <span
                            className={`material-symbols-outlined text-[20px] ${
                                actionToast.type === "success"
                                    ? "text-[#4edea3]"
                                    : "text-red-200"
                            }`}
                        >
                            {actionToast.type === "success" ? "check_circle" : "error"}
                        </span>
                        <span className="max-w-xs">{actionToast.message}</span>
                        <button
                            type="button"
                            onClick={() => setActionToast(null)}
                            className="p-1 rounded-lg hover:bg-white/20 transition-colors ml-1"
                        >
                            <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
