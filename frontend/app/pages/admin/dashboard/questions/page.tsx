"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    AdminBankQuestionResponse,
    AdminSubjectResponse,
    createAdminBankQuestion,
    fetchAdminQuestionsBySubject,
    fetchAdminSubjects,
    updateAdminBankQuestion,
} from "../../../../services/adminService";

const PAGE_SIZE = 10;

function formatDateTime(value?: string | null): string {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    const day = pad(parsed.getDate());
    const month = pad(parsed.getMonth() + 1);
    const year = parsed.getFullYear();
    const hours = pad(parsed.getHours());
    const minutes = pad(parsed.getMinutes());
    const seconds = pad(parsed.getSeconds());
    return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

type QuestionModalState =
    | { mode: "create" }
    | { mode: "edit"; question: AdminBankQuestionResponse }
    | null;

export default function AdminQuestionsPage() {
    const [subjects, setSubjects] = useState<AdminSubjectResponse[]>([]);
    const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
    const [questions, setQuestions] = useState<AdminBankQuestionResponse[]>([]);

    const [searchQuery, setSearchQuery] = useState("");
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);

    const [isLoadingSubjects, setIsLoadingSubjects] = useState(true);
    const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [modalState, setModalState] = useState<QuestionModalState>(null);
    const [contentDraft, setContentDraft] = useState("");
    const [modalError, setModalError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [toast, setToast] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    // 1. Tải danh sách môn học (GET /api/v1/admin/subjects)
    useEffect(() => {
        setIsLoadingSubjects(true);
        setErrorMessage(null);
        fetchAdminSubjects()
            .then((subjectList) => {
                setSubjects(subjectList);
                if (subjectList.length > 0) {
                    setSelectedSubjectId(subjectList[0].subjectId);
                }
            })
            .catch((err) => {
                setErrorMessage(
                    err instanceof Error
                        ? err.message
                        : "Không thể tải danh sách môn học."
                );
            })
            .finally(() => setIsLoadingSubjects(false));
    }, []);

    // 2. Tải danh sách câu hỏi theo môn học (GET /api/v1/admin/subjects/{subjectId}/questions)
    const loadQuestions = useCallback(async (subjectId: string, targetPage: number) => {
        if (!subjectId) {
            setQuestions([]);
            setTotalElements(0);
            setTotalPages(0);
            return;
        }
        setIsLoadingQuestions(true);
        setErrorMessage(null);
        try {
            const res = await fetchAdminQuestionsBySubject(subjectId, targetPage, PAGE_SIZE);
            setQuestions(res.items);
            setPage(res.page);
            setTotalElements(res.totalElements);
            setTotalPages(res.totalPages);
        } catch (err) {
            setErrorMessage(
                err instanceof Error
                    ? err.message
                    : "Không thể tải danh sách câu hỏi."
            );
            setQuestions([]);
        } finally {
            setIsLoadingQuestions(false);
        }
    }, []);

    useEffect(() => {
        if (selectedSubjectId) {
            loadQuestions(selectedSubjectId, page);
        }
    }, [selectedSubjectId, page, loadQuestions]);

    const selectedSubject = useMemo(
        () => subjects.find((s) => s.subjectId === selectedSubjectId) || null,
        [subjects, selectedSubjectId]
    );

    const visibleQuestions = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return questions;
        return questions.filter((item) => item.content.toLowerCase().includes(q));
    }, [questions, searchQuery]);

    const handleSelectSubject = (subjectId: string) => {
        if (subjectId === selectedSubjectId) return;
        setSelectedSubjectId(subjectId);
        setPage(0);
        setSearchQuery("");
    };

    const openCreateModal = () => {
        if (!selectedSubject) return;
        setModalState({ mode: "create" });
        setContentDraft("");
        setModalError(null);
    };

    const openEditModal = (question: AdminBankQuestionResponse) => {
        setModalState({ mode: "edit", question });
        setContentDraft(question.content);
        setModalError(null);
    };

    const closeModal = () => {
        if (isSubmitting) return;
        setModalState(null);
        setContentDraft("");
        setModalError(null);
    };

    // 3 & 4. Tạo mới (POST) hoặc sửa câu hỏi (PATCH)
    const handleSubmitModal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!modalState || isSubmitting) return;

        const trimmed = contentDraft.trim();
        if (!trimmed) {
            setModalError("Nội dung câu hỏi không được để trống.");
            return;
        }

        setIsSubmitting(true);
        setModalError(null);
        try {
            if (modalState.mode === "create") {
                if (!selectedSubjectId) return;
                await createAdminBankQuestion(selectedSubjectId, trimmed);
                setModalState(null);
                setContentDraft("");
                setToast({
                    type: "success",
                    message: "Đã thêm câu hỏi mới vào ngân hàng câu hỏi thành công!",
                });
                if (page !== 0) {
                    setPage(0);
                } else {
                    await loadQuestions(selectedSubjectId, 0);
                }
            } else {
                const updated = await updateAdminBankQuestion(
                    modalState.question.questionId,
                    trimmed
                );
                setQuestions((prev) =>
                    prev.map((q) => (q.questionId === updated.questionId ? updated : q))
                );
                setModalState(null);
                setContentDraft("");
                setToast({
                    type: "success",
                    message: "Đã cập nhật nội dung câu hỏi thành công!",
                });
            }
        } catch (err) {
            setModalError(
                err instanceof Error
                    ? err.message
                    : "Có lỗi xảy ra khi lưu câu hỏi."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    useEffect(() => {
        if (!modalState) return;
        const onKeyDown = (ev: KeyboardEvent) => {
            if (ev.key === "Escape" && !isSubmitting) {
                setModalState(null);
                setContentDraft("");
                setModalError(null);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [modalState, isSubmitting]);

    return (
        <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] antialiased">
            {toast && (
                <div
                    className={`fixed top-20 right-6 z-[110] px-4 py-3 rounded-xl shadow-xl border flex items-center gap-2.5 text-xs font-bold max-w-md ${
                        toast.type === "error"
                            ? "bg-red-900 text-red-100 border-red-700"
                            : "bg-[#004a31] text-[#6ffbbe] border-[#4edea3]/30"
                    }`}
                >
                    <span className="material-symbols-outlined text-[18px]">
                        {toast.type === "error" ? "error" : "check_circle"}
                    </span>
                    <span>{toast.message}</span>
                </div>
            )}

            <div className="w-full px-6 pt-6 pb-10 max-w-7xl mx-auto flex flex-col gap-6">
                {/* Header Banner */}
                <section className="relative w-full rounded-2xl bg-white p-6 shadow-sm overflow-hidden border border-slate-100">
                    <div className="absolute -right-20 -top-24 w-96 h-96 rounded-full bg-[#dce1ff]/35 blur-3xl pointer-events-none" />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div>
                            <nav
                                aria-label="Breadcrumb"
                                className="flex items-center gap-1 text-[#515f74] text-xs font-semibold mb-1.5"
                            >
                                <Link
                                    href="/pages/admin/dashboard/users"
                                    className="hover:text-[#00236f] transition-colors flex items-center gap-1"
                                >
                                    <span className="material-symbols-outlined text-[15px]">home</span>
                                    <span>Admin Dashboard</span>
                                </Link>
                                <span className="material-symbols-outlined text-[14px]">
                                    chevron_right
                                </span>
                                <span className="text-[#00236f]">Quản lý câu hỏi</span>
                            </nav>
                            <h1 className="text-2xl sm:text-3xl font-bold text-[#00236f] tracking-tight">
                                Quản Lý Ngân Hàng Câu Hỏi
                            </h1>
                            <p className="text-xs sm:text-sm text-[#515f74] mt-1">
                                Chọn môn học để xem danh sách câu hỏi, thêm câu hỏi mới
                                hoặc chỉnh sửa nội dung câu hỏi hiện có.
                            </p>
                        </div>

                        <button
                            type="button"
                            disabled={!selectedSubject || isLoadingSubjects}
                            onClick={openCreateModal}
                            className="px-4 py-2.5 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 transition-colors w-fit cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
                        >
                            <span className="material-symbols-outlined text-[18px]">add_circle</span>
                            <span>Thêm câu hỏi mới</span>
                        </button>
                    </div>
                </section>

                {/* KPI Cards */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatCard
                        title="Môn học hiện có"
                        value={String(subjects.length)}
                        subtitle="Lấy từ hệ thống Subject"
                        icon="menu_book"
                        iconBg="bg-[#eff4ff] text-[#00236f]"
                    />
                    <StatCard
                        title="Môn học đang chọn"
                        value={selectedSubject ? selectedSubject.subjectCode : "—"}
                        subtitle={
                            selectedSubject ? selectedSubject.subjectName : "Chưa chọn môn học"
                        }
                        icon="subject"
                        iconBg="bg-sky-50 text-sky-700"
                    />
                    <StatCard
                        title="Tổng câu hỏi của môn"
                        value={String(totalElements)}
                        subtitle="Trong ngân hàng câu hỏi"
                        icon="quiz"
                        iconBg="bg-emerald-50 text-emerald-700"
                    />
                </section>

                {/* Subject Selector */}
                <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5 max-w-xl">
                        <label className="text-xs font-bold text-[#00236f] flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[16px]">menu_book</span>
                            <span>Chọn môn học (Subject)</span>
                        </label>
                        <select
                            value={selectedSubjectId}
                            onChange={(e) => handleSelectSubject(e.target.value)}
                            disabled={isLoadingSubjects}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold text-[#0b1c30] outline-none focus:border-[#00236f] cursor-pointer"
                        >
                            {subjects.length === 0 ? (
                                <option value="">
                                    {isLoadingSubjects
                                        ? "Đang tải danh sách môn học..."
                                        : "Chưa có môn học nào"}
                                </option>
                            ) : (
                                subjects.map((subj) => (
                                    <option key={subj.subjectId} value={subj.subjectId}>
                                        {subj.subjectCode} - {subj.subjectName}
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    {subjects.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                            <span className="text-[11px] font-bold text-[#515f74] mr-1">
                                Chọn nhanh môn:
                            </span>
                            {subjects.map((subj) => {
                                const active = subj.subjectId === selectedSubjectId;
                                return (
                                    <button
                                        key={subj.subjectId}
                                        type="button"
                                        onClick={() => handleSelectSubject(subj.subjectId)}
                                        className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                                            active
                                                ? "bg-[#00236f] text-white border-[#00236f] shadow-xs"
                                                : "bg-slate-50 text-[#0b1c30] border-slate-200 hover:bg-[#eff4ff]"
                                        }`}
                                        title={subj.subjectName}
                                    >
                                        {subj.subjectCode}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Questions Table */}
                <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-md">
                            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                                search
                            </span>
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Tìm nhanh nội dung câu hỏi trong trang này..."
                                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0b1c30] focus:bg-white focus:border-[#00236f] outline-none"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={!selectedSubjectId || isLoadingQuestions}
                                onClick={() => loadQuestions(selectedSubjectId, page)}
                                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0b1c30] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span
                                    className={`material-symbols-outlined text-[16px] ${
                                        isLoadingQuestions ? "animate-spin" : ""
                                    }`}
                                >
                                    refresh
                                </span>
                                <span>Làm mới</span>
                            </button>

                            <button
                                type="button"
                                disabled={!selectedSubject || isLoadingSubjects}
                                onClick={openCreateModal}
                                className="px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span className="material-symbols-outlined text-[17px]">add</span>
                                <span>Thêm câu hỏi</span>
                            </button>
                        </div>
                    </div>

                    {errorMessage && (
                        <div className="m-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between gap-2">
                            <span>{errorMessage}</span>
                            {selectedSubjectId && (
                                <button
                                    type="button"
                                    onClick={() => loadQuestions(selectedSubjectId, page)}
                                    className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                                >
                                    Thử lại
                                </button>
                            )}
                        </div>
                    )}

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-[#515f74]">
                                    <th className="p-4 w-16 text-center">STT</th>
                                    <th className="p-4 w-32">Mã môn</th>
                                    <th className="p-4">Nội dung câu hỏi</th>
                                    <th className="p-4 w-44">Ngày tạo</th>
                                    <th className="p-4 w-28 text-right">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {isLoadingSubjects || isLoadingQuestions ? (
                                    <tr>
                                        <td colSpan={5} className="p-10 text-center text-slate-400">
                                            Đang tải danh sách câu hỏi...
                                        </td>
                                    </tr>
                                ) : !selectedSubject ? (
                                    <tr>
                                        <td colSpan={5} className="p-10 text-center text-slate-400">
                                            Vui lòng chọn một môn học để xem ngân hàng câu hỏi.
                                        </td>
                                    </tr>
                                ) : visibleQuestions.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="p-10 text-center text-slate-400">
                                            {searchQuery.trim()
                                                ? "Không tìm thấy câu hỏi nào khớp với từ khóa."
                                                : "Môn học này chưa có câu hỏi nào. Hãy bấm \"Thêm câu hỏi\" để tạo mới."}
                                        </td>
                                    </tr>
                                ) : (
                                    visibleQuestions.map((item, idx) => (
                                        <tr
                                            key={item.questionId}
                                            className="hover:bg-[#f8f9ff] transition-colors align-top"
                                        >
                                            <td className="p-4 text-center font-mono font-bold text-[#515f74]">
                                                {page * PAGE_SIZE + idx + 1}
                                            </td>
                                            <td className="p-4">
                                                <span className="px-2.5 py-1 rounded-full bg-[#eff4ff] text-[#00236f] border border-[#dce1ff] font-mono font-bold text-[11px] inline-block">
                                                    {item.subjectCode}
                                                </span>
                                            </td>
                                            <td className="p-4 text-[#0b1c30] leading-relaxed whitespace-pre-wrap break-words">
                                                {item.content}
                                            </td>
                                            <td className="p-4 text-[#515f74] font-mono text-[11px] whitespace-nowrap">
                                                {formatDateTime(item.createdAt)}
                                            </td>
                                            <td className="p-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(item)}
                                                    className="px-3 py-1.5 rounded-lg bg-[#eff4ff] hover:bg-[#dce9ff] text-[#00236f] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                                >
                                                    <span className="material-symbols-outlined text-[15px]">
                                                        edit
                                                    </span>
                                                    <span>Sửa</span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    <div className="px-4 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                        <div className="text-[#515f74] font-medium">
                            Trang{" "}
                            <strong className="text-[#0b1c30]">
                                {totalPages === 0 ? 0 : page + 1}
                            </strong>{" "}
                            / <strong className="text-[#0b1c30]">{totalPages}</strong> • Tổng{" "}
                            <strong className="text-[#00236f]">{totalElements}</strong> câu hỏi
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={page <= 0 || isLoadingQuestions}
                                onClick={() => setPage((p) => Math.max(p - 1, 0))}
                                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#0b1c30] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span className="material-symbols-outlined text-[16px]">
                                    chevron_left
                                </span>
                                <span>Trang trước</span>
                            </button>
                            <button
                                type="button"
                                disabled={page + 1 >= totalPages || isLoadingQuestions}
                                onClick={() => setPage((p) => p + 1)}
                                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#0b1c30] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span>Trang sau</span>
                                <span className="material-symbols-outlined text-[16px]">
                                    chevron_right
                                </span>
                            </button>
                        </div>
                    </div>
                </section>
            </div>

            {/* Modal Tạo mới / Sửa câu hỏi */}
            {modalState && (
                <div
                    className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
                    onClick={closeModal}
                >
                    <div
                        className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-9 h-9 rounded-xl bg-[#eff4ff] text-[#00236f] flex items-center justify-center">
                                    <span className="material-symbols-outlined text-[20px]">
                                        {modalState.mode === "create" ? "add_circle" : "edit_note"}
                                    </span>
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-[#00236f]">
                                        {modalState.mode === "create"
                                            ? "Thêm câu hỏi mới"
                                            : "Chỉnh sửa nội dung câu hỏi"}
                                    </h2>
                                    <p className="text-[11px] text-[#515f74]">
                                        Môn học:{" "}
                                        <strong className="text-[#0b1c30]">
                                            {modalState.mode === "create"
                                                ? `${selectedSubject?.subjectCode ?? ""} - ${selectedSubject?.subjectName ?? ""}`
                                                : `${modalState.question.subjectCode} - ${modalState.question.subjectName}`}
                                        </strong>
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={closeModal}
                                disabled={isSubmitting}
                                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer disabled:opacity-40"
                                aria-label="Đóng"
                            >
                                <span className="material-symbols-outlined text-[20px]">close</span>
                            </button>
                        </div>

                        <form onSubmit={handleSubmitModal} className="p-6 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="question-content-input"
                                    className="text-xs font-bold text-[#0b1c30]"
                                >
                                    Nội dung câu hỏi <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    id="question-content-input"
                                    rows={6}
                                    value={contentDraft}
                                    onChange={(e) => {
                                        setContentDraft(e.target.value);
                                        if (modalError) setModalError(null);
                                    }}
                                    placeholder="Nhập nội dung câu hỏi tự luận cho môn học..."
                                    disabled={isSubmitting}
                                    autoFocus
                                    className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00236f] outline-none text-xs leading-relaxed text-[#0b1c30] resize-y"
                                />
                                <div className="flex items-center justify-between text-[11px] text-slate-400">
                                    <span>
                                        {modalState.mode === "create"
                                            ? "Hệ thống sẽ tự động kiểm tra trùng lặp nội dung trong cùng môn học."
                                            : "Khoảng trắng thừa đầu/cuối sẽ được tự động chuẩn hóa."}
                                    </span>
                                    <span>{contentDraft.trim().length} ký tự</span>
                                </div>
                            </div>

                            {modalError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-start gap-2">
                                    <span className="material-symbols-outlined text-[17px] shrink-0">
                                        error
                                    </span>
                                    <span>{modalError}</span>
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={isSubmitting}
                                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#515f74] text-xs font-bold cursor-pointer disabled:opacity-40"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting || !contentDraft.trim()}
                                    className="px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <span
                                        className={`material-symbols-outlined text-[17px] ${
                                            isSubmitting ? "animate-spin" : ""
                                        }`}
                                    >
                                        {isSubmitting
                                            ? "progress_activity"
                                            : modalState.mode === "create"
                                            ? "add_circle"
                                            : "save"}
                                    </span>
                                    <span>
                                        {isSubmitting
                                            ? "Đang lưu..."
                                            : modalState.mode === "create"
                                            ? "Lưu câu hỏi"
                                            : "Cập nhật"}
                                    </span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function StatCard({
    title,
    value,
    subtitle,
    icon,
    iconBg,
}: {
    title: string;
    value: string;
    subtitle: string;
    icon: string;
    iconBg: string;
}) {
    return (
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between gap-4">
            <div className="min-w-0">
                <div className="text-xs font-semibold text-[#515f74]">{title}</div>
                <div className="text-2xl font-bold text-[#0b1c30] mt-1 truncate">{value}</div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate" title={subtitle}>
                    {subtitle}
                </div>
            </div>
            <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconBg}`}
            >
                <span className="material-symbols-outlined text-[24px]">{icon}</span>
            </div>
        </div>
    );
}
