"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    AdminMajorResponse,
    AdminSubjectResponse,
    assignSubjectsToMajor,
    createAdminMajor,
    createAdminSubject,
    fetchAdminMajors,
    fetchAdminSubjects,
    fetchAdminSubjectsByMajor,
} from "../../../../services/adminService";

export default function AdminMajorSubjectsPage() {
    const [majors, setMajors] = useState<AdminMajorResponse[]>([]);
    const [allSubjects, setAllSubjects] = useState<AdminSubjectResponse[]>([]);

    const [majorSearch, setMajorSearch] = useState("");
    const [subjectSearch, setSubjectSearch] = useState("");
    const [onlySelectedSubjects, setOnlySelectedSubjects] = useState(false);

    const [selectedMajor, setSelectedMajor] = useState<AdminMajorResponse | null>(null);
    const [initialAssignedIds, setInitialAssignedIds] = useState<Set<string>>(new Set());
    const [selectedSubjectIds, setSelectedSubjectIds] = useState<Set<string>>(new Set());

    const [isLoadingMeta, setIsLoadingMeta] = useState(true);
    const [isLoadingAssigned, setIsLoadingAssigned] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Modal Tạo ngành mới
    const [isCreateMajorOpen, setIsCreateMajorOpen] = useState(false);
    const [newMajorCode, setNewMajorCode] = useState("");
    const [newMajorName, setNewMajorName] = useState("");
    const [createMajorError, setCreateMajorError] = useState<string | null>(null);
    const [isCreatingMajor, setIsCreatingMajor] = useState(false);

    // Modal Tạo môn học mới
    const [isCreateSubjectOpen, setIsCreateSubjectOpen] = useState(false);
    const [newSubjectCode, setNewSubjectCode] = useState("");
    const [newSubjectName, setNewSubjectName] = useState("");
    const [createSubjectError, setCreateSubjectError] = useState<string | null>(null);
    const [isCreatingSubject, setIsCreatingSubject] = useState(false);

    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [panelError, setPanelError] = useState<string | null>(null);
    const [toast, setToast] = useState<{
        type: "success" | "error";
        message: string;
    } | null>(null);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    // 1. Tải danh sách ngành học & toàn bộ môn học
    const loadMeta = useCallback(async () => {
        setIsLoadingMeta(true);
        setErrorMessage(null);
        try {
            const [majorList, subjectList] = await Promise.all([
                fetchAdminMajors(),
                fetchAdminSubjects(),
            ]);
            setMajors(majorList);
            setAllSubjects(subjectList);
            setSelectedMajor((prev) => {
                if (prev && majorList.some((m) => m.majorId === prev.majorId)) {
                    return prev;
                }
                return majorList.length > 0 ? majorList[0] : null;
            });
        } catch (err) {
            setErrorMessage(
                err instanceof Error
                    ? err.message
                    : "Không thể tải danh sách ngành học và môn học."
            );
        } finally {
            setIsLoadingMeta(false);
        }
    }, []);

    useEffect(() => {
        loadMeta();
    }, [loadMeta]);

    // 2. Tải danh sách môn học đã gán cho ngành đang chọn (GET /api/v1/admin/majors/{majorId}/subjects)
    const loadAssignedSubjects = useCallback(async (majorId: string) => {
        setIsLoadingAssigned(true);
        setPanelError(null);
        try {
            const assigned = await fetchAdminSubjectsByMajor(majorId);
            const idSet = new Set(assigned.map((s) => s.subjectId));
            setInitialAssignedIds(idSet);
            setSelectedSubjectIds(new Set(idSet));
        } catch (err) {
            setPanelError(
                err instanceof Error
                    ? err.message
                    : "Không thể tải danh sách môn học của ngành."
            );
            setInitialAssignedIds(new Set());
            setSelectedSubjectIds(new Set());
        } finally {
            setIsLoadingAssigned(false);
        }
    }, []);

    useEffect(() => {
        if (selectedMajor) {
            loadAssignedSubjects(selectedMajor.majorId);
        } else {
            setInitialAssignedIds(new Set());
            setSelectedSubjectIds(new Set());
        }
    }, [selectedMajor, loadAssignedSubjects]);

    const visibleMajors = useMemo(() => {
        const q = majorSearch.trim().toLowerCase();
        if (!q) return majors;
        return majors.filter(
            (m) =>
                m.majorCode.toLowerCase().includes(q) ||
                m.majorName.toLowerCase().includes(q)
        );
    }, [majors, majorSearch]);

    const visibleSubjects = useMemo(() => {
        const q = subjectSearch.trim().toLowerCase();
        return allSubjects.filter((s) => {
            if (onlySelectedSubjects && !selectedSubjectIds.has(s.subjectId)) return false;
            if (!q) return true;
            return (
                s.subjectCode.toLowerCase().includes(q) ||
                s.subjectName.toLowerCase().includes(q)
            );
        });
    }, [allSubjects, subjectSearch, onlySelectedSubjects, selectedSubjectIds]);

    const hasUnsavedChanges = useMemo(() => {
        if (initialAssignedIds.size !== selectedSubjectIds.size) return true;
        for (const id of selectedSubjectIds) {
            if (!initialAssignedIds.has(id)) return true;
        }
        return false;
    }, [initialAssignedIds, selectedSubjectIds]);

    const toggleSubject = (subjectId: string) => {
        setSelectedSubjectIds((prev) => {
            const next = new Set(prev);
            if (next.has(subjectId)) next.delete(subjectId);
            else next.add(subjectId);
            return next;
        });
    };

    const handleSelectAllVisibleSubjects = () => {
        setSelectedSubjectIds((prev) => {
            const next = new Set(prev);
            visibleSubjects.forEach((s) => next.add(s.subjectId));
            return next;
        });
    };

    const handleClearAllSubjects = () => {
        setSelectedSubjectIds(new Set());
    };

    const handleResetChanges = () => {
        setSelectedSubjectIds(new Set(initialAssignedIds));
    };

    const handleOpenCreateMajor = () => {
        setNewMajorCode("");
        setNewMajorName("");
        setCreateMajorError(null);
        setIsCreateMajorOpen(true);
    };

    const handleCreateMajor = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = newMajorCode.trim().toUpperCase();
        const name = newMajorName.trim();
        if (!code) {
            setCreateMajorError("Mã ngành học không được để trống.");
            return;
        }
        if (code.length > 10) {
            setCreateMajorError("Mã ngành học không được vượt quá 10 ký tự.");
            return;
        }
        if (!name) {
            setCreateMajorError("Tên ngành học không được để trống.");
            return;
        }

        setIsCreatingMajor(true);
        setCreateMajorError(null);
        try {
            const created = await createAdminMajor(code, name);
            setMajors((prev) =>
                [...prev, created].sort((a, b) => a.majorCode.localeCompare(b.majorCode))
            );
            setSelectedMajor(created);
            setIsCreateMajorOpen(false);
            setToast({
                type: "success",
                message: `Đã tạo ngành học ${created.majorCode} - ${created.majorName} thành công!`,
            });
        } catch (err) {
            setCreateMajorError(
                err instanceof Error ? err.message : "Không thể tạo ngành học mới."
            );
        } finally {
            setIsCreatingMajor(false);
        }
    };

    const handleOpenCreateSubject = () => {
        setNewSubjectCode("");
        setNewSubjectName("");
        setCreateSubjectError(null);
        setIsCreateSubjectOpen(true);
    };

    const handleCreateSubject = async (e: React.FormEvent) => {
        e.preventDefault();
        const code = newSubjectCode.trim().toUpperCase();
        const name = newSubjectName.trim();
        if (!code) {
            setCreateSubjectError("Mã môn học không được để trống.");
            return;
        }
        if (code.length > 10) {
            setCreateSubjectError("Mã môn học không được vượt quá 10 ký tự.");
            return;
        }
        if (!name) {
            setCreateSubjectError("Tên môn học không được để trống.");
            return;
        }

        setIsCreatingSubject(true);
        setCreateSubjectError(null);
        try {
            const created = await createAdminSubject(code, name);
            setAllSubjects((prev) =>
                [...prev, created].sort((a, b) => a.subjectCode.localeCompare(b.subjectCode))
            );
            setIsCreateSubjectOpen(false);
            setToast({
                type: "success",
                message: `Đã tạo môn học ${created.subjectCode} - ${created.subjectName} thành công!`,
            });
        } catch (err) {
            setCreateSubjectError(
                err instanceof Error ? err.message : "Không thể tạo môn học mới."
            );
        } finally {
            setIsCreatingSubject(false);
        }
    };

    // 3. Lưu gán môn học cho ngành (PUT /api/v1/admin/majors/{majorId}/subjects)
    const handleSaveAssignment = async () => {
        if (!selectedMajor || isSaving) return;
        setIsSaving(true);
        setPanelError(null);
        try {
            const res = await assignSubjectsToMajor(
                selectedMajor.majorId,
                Array.from(selectedSubjectIds)
            );
            const updatedSet = new Set(res.subjects.map((s) => s.subjectId));
            setInitialAssignedIds(updatedSet);
            setSelectedSubjectIds(new Set(updatedSet));
            setToast({
                type: "success",
                message: `Đã lưu ${res.assignedCount} môn học cho ngành ${res.majorCode} - ${res.majorName}!`,
            });
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Không thể lưu danh sách môn học cho ngành.";
            setPanelError(msg);
            setToast({ type: "error", message: msg });
        } finally {
            setIsSaving(false);
        }
    };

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
                                <span className="text-[#00236f]">Ngành &amp; Môn học</span>
                            </nav>
                            <h1 className="text-2xl sm:text-3xl font-bold text-[#00236f] tracking-tight">
                                Quản Lý Ngành &amp; Môn Học
                            </h1>
                            <p className="text-xs sm:text-sm text-[#515f74] mt-1">
                                Chọn ngành học để xem danh sách môn học đang áp dụng và đồng bộ môn
                                học cho từng ngành.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={handleOpenCreateMajor}
                                className="px-4 py-2.5 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                            >
                                <span className="material-symbols-outlined text-[17px]">
                                    add_circle
                                </span>
                                <span>Tạo ngành mới</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleOpenCreateSubject}
                                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                            >
                                <span className="material-symbols-outlined text-[17px]">
                                    library_add
                                </span>
                                <span>Tạo môn học mới</span>
                            </button>
                        </div>
                    </div>
                </section>

                {/* KPI Cards */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatCard
                        title="Tổng ngành học (Major)"
                        value={String(majors.length)}
                        subtitle="Danh mục ngành đào tạo"
                        icon="school"
                        iconBg="bg-[#eff4ff] text-[#00236f]"
                    />
                    <StatCard
                        title="Tổng môn học (Subject)"
                        value={String(allSubjects.length)}
                        subtitle="Môn học hiện có trong hệ thống"
                        icon="menu_book"
                        iconBg="bg-sky-50 text-sky-700"
                    />
                    <StatCard
                        title="Môn đang chọn cho ngành"
                        value={String(selectedSubjectIds.size)}
                        subtitle={
                            selectedMajor
                                ? `${selectedMajor.majorCode} • ${selectedMajor.majorName}`
                                : "Chưa chọn ngành học"
                        }
                        icon="account_tree"
                        iconBg="bg-emerald-50 text-emerald-700"
                    />
                </section>

                {/* Main 2-panel Workspace */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Panel: Majors List */}
                    <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                        <div className="p-4 border-b border-slate-100 flex flex-col gap-3">
                            <div>
                                <h2 className="text-sm font-bold text-[#00236f] flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-[18px]">
                                        school
                                    </span>
                                    <span>Danh sách ngành học</span>
                                </h2>
                                <p className="text-[11px] text-[#515f74] mt-0.5">
                                    Nhấn vào một ngành để xem và gán môn học.
                                </p>
                            </div>

                            <div className="relative">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">
                                    search
                                </span>
                                <input
                                    type="text"
                                    value={majorSearch}
                                    onChange={(e) => setMajorSearch(e.target.value)}
                                    placeholder="Tìm mã ngành, tên ngành..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0b1c30] focus:bg-white focus:border-[#00236f] outline-none"
                                />
                            </div>
                        </div>

                        {errorMessage && (
                            <div className="m-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between gap-2">
                                <span>{errorMessage}</span>
                                <button
                                    type="button"
                                    onClick={loadMeta}
                                    className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer shrink-0"
                                >
                                    Thử lại
                                </button>
                            </div>
                        )}

                        <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
                            {isLoadingMeta ? (
                                <div className="p-10 text-center text-xs text-slate-400">
                                    Đang tải danh sách ngành học...
                                </div>
                            ) : visibleMajors.length === 0 ? (
                                <div className="p-10 text-center text-xs text-slate-400">
                                    Không có ngành học nào phù hợp.
                                </div>
                            ) : (
                                visibleMajors.map((major) => {
                                    const isSelected = selectedMajor?.majorId === major.majorId;
                                    return (
                                        <button
                                            key={major.majorId}
                                            type="button"
                                            onClick={() => setSelectedMajor(major)}
                                            className={`w-full p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                                isSelected
                                                    ? "bg-[#eff4ff]"
                                                    : "hover:bg-[#f8f9ff]"
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-md bg-[#00236f] text-white font-mono font-bold text-[11px]">
                                                        {major.majorCode}
                                                    </span>
                                                    <span className="font-bold text-xs text-[#0b1c30] truncate">
                                                        {major.majorName}
                                                    </span>
                                                </div>
                                            </div>
                                            <span
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                                                    isSelected
                                                        ? "bg-[#00236f] text-white"
                                                        : "bg-slate-100 text-[#515f74]"
                                                }`}
                                            >
                                                <span className="material-symbols-outlined text-[14px]">
                                                    {isSelected ? "check" : "chevron_right"}
                                                </span>
                                                <span>{isSelected ? "Đang chọn" : "Gán môn"}</span>
                                            </span>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* Right Panel: Assign Subjects to Selected Major */}
                    <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-sm font-bold text-[#00236f] flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-[18px]">
                                        menu_book
                                    </span>
                                    <span>Môn học thuộc ngành</span>
                                </h2>
                                {hasUnsavedChanges && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                        Chưa lưu thay đổi
                                    </span>
                                )}
                            </div>

                            {selectedMajor ? (
                                <div className="mt-3 p-3 rounded-xl bg-[#f8f9ff] border border-[#dce1ff]/80 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <span className="font-bold text-xs text-[#0b1c30] block truncate">
                                            {selectedMajor.majorName}
                                        </span>
                                        <span className="text-[11px] text-[#515f74]">
                                            Chọn các môn học áp dụng cho ngành này rồi nhấn Lưu.
                                        </span>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-md bg-[#00236f] text-white font-mono font-bold text-[11px] shrink-0">
                                        {selectedMajor.majorCode}
                                    </span>
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400 mt-2">
                                    Chưa có ngành học nào được chọn.
                                </p>
                            )}
                        </div>

                        <div className="p-4 flex flex-col gap-3">
                            {/* Filter & Bulk actions */}
                            <div className="flex flex-col gap-2">
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                    <div className="relative flex-1">
                                        <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">
                                            search
                                        </span>
                                        <input
                                            type="text"
                                            value={subjectSearch}
                                            onChange={(e) => setSubjectSearch(e.target.value)}
                                            placeholder="Tìm mã môn, tên môn (VD: SWP391)..."
                                            disabled={!selectedMajor || isLoadingMeta}
                                            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0b1c30] focus:bg-white focus:border-[#00236f] outline-none disabled:opacity-50"
                                        />
                                    </div>

                                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#515f74] cursor-pointer select-none whitespace-nowrap">
                                        <input
                                            type="checkbox"
                                            checked={onlySelectedSubjects}
                                            onChange={(e) =>
                                                setOnlySelectedSubjects(e.target.checked)
                                            }
                                            disabled={!selectedMajor}
                                            className="accent-[#00236f] cursor-pointer"
                                        />
                                        <span>Chỉ hiện đã chọn</span>
                                    </label>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={
                                                !selectedMajor || visibleSubjects.length === 0
                                            }
                                            onClick={handleSelectAllVisibleSubjects}
                                            className="font-bold text-[#00236f] hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                            Chọn tất cả
                                        </button>
                                        <span className="text-slate-300">|</span>
                                        <button
                                            type="button"
                                            disabled={
                                                !selectedMajor || selectedSubjectIds.size === 0
                                            }
                                            onClick={handleClearAllSubjects}
                                            className="font-bold text-red-600 hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                            Bỏ chọn hết
                                        </button>
                                    </div>

                                    {hasUnsavedChanges && (
                                        <button
                                            type="button"
                                            onClick={handleResetChanges}
                                            className="font-bold text-[#515f74] hover:text-[#0b1c30] cursor-pointer"
                                        >
                                            Hoàn tác
                                        </button>
                                    )}
                                </div>
                            </div>

                            {panelError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                                    {panelError}
                                </div>
                            )}

                            {/* Subject Checkboxes Grid */}
                            {isLoadingMeta || isLoadingAssigned ? (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    Đang tải danh sách môn học...
                                </div>
                            ) : !selectedMajor ? (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    Chọn một ngành học bên trái để bắt đầu gán môn học.
                                </div>
                            ) : visibleSubjects.length === 0 ? (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    Không tìm thấy môn học nào phù hợp.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto pr-1">
                                    {visibleSubjects.map((subj) => {
                                        const checked = selectedSubjectIds.has(subj.subjectId);
                                        return (
                                            <button
                                                key={subj.subjectId}
                                                type="button"
                                                onClick={() => toggleSubject(subj.subjectId)}
                                                className={`px-3.5 py-3 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                                                    checked
                                                        ? "bg-[#eff4ff] border-[#00236f] text-[#00236f] shadow-xs"
                                                        : "bg-slate-50/70 border-slate-200 text-[#0b1c30] hover:bg-slate-100"
                                                }`}
                                            >
                                                <div className="min-w-0">
                                                    <div className="font-mono font-bold text-xs">
                                                        {subj.subjectCode}
                                                    </div>
                                                    <div className="text-[11px] text-[#515f74] line-clamp-1 mt-0.5">
                                                        {subj.subjectName}
                                                    </div>
                                                </div>
                                                <span
                                                    className={`material-symbols-outlined text-[18px] shrink-0 ${
                                                        checked
                                                            ? "text-[#00236f]"
                                                            : "text-slate-300"
                                                    }`}
                                                >
                                                    {checked
                                                        ? "check_box"
                                                        : "check_box_outline_blank"}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Save Footer */}
                        <div className="p-4 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3">
                            <span className="text-xs text-[#515f74] font-medium">
                                Đã chọn{" "}
                                <strong className="text-[#00236f]">
                                    {selectedSubjectIds.size}
                                </strong>{" "}
                                / {allSubjects.length} môn học
                            </span>

                            <button
                                type="button"
                                disabled={
                                    !selectedMajor ||
                                    isLoadingAssigned ||
                                    isSaving ||
                                    !hasUnsavedChanges
                                }
                                onClick={handleSaveAssignment}
                                className="px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span
                                    className={`material-symbols-outlined text-[17px] ${
                                        isSaving ? "animate-spin" : ""
                                    }`}
                                >
                                    {isSaving ? "progress_activity" : "save"}
                                </span>
                                <span>
                                    {isSaving
                                        ? "Đang lưu..."
                                        : `Lưu gán môn (${selectedSubjectIds.size} môn)`}
                                </span>
                            </button>
                        </div>
                    </div>
                </section>
            </div>

            {/* Modal Tạo Ngành Học Mới */}
            {isCreateMajorOpen && (
                <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-xl bg-[#eff4ff] text-[#00236f] flex items-center justify-center">
                                    <span className="material-symbols-outlined text-[19px]">
                                        school
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-[#00236f]">
                                        Tạo ngành học mới
                                    </h3>
                                    <p className="text-[11px] text-[#515f74]">
                                        Mã ngành tự động chuyển in hoa (tối đa 10 ký tự)
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isCreatingMajor}
                                onClick={() => setIsCreateMajorOpen(false)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                            >
                                <span className="material-symbols-outlined text-[20px]">close</span>
                            </button>
                        </div>

                        <form onSubmit={handleCreateMajor} className="p-5 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="new-major-code"
                                    className="text-xs font-bold text-[#0b1c30]"
                                >
                                    Mã ngành học <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="new-major-code"
                                    type="text"
                                    value={newMajorCode}
                                    onChange={(e) => {
                                        setNewMajorCode(e.target.value.toUpperCase());
                                        if (createMajorError) setCreateMajorError(null);
                                    }}
                                    maxLength={10}
                                    placeholder="Ví dụ: AI"
                                    autoFocus
                                    disabled={isCreatingMajor}
                                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00236f] text-sm font-mono font-bold text-[#0b1c30] outline-none uppercase"
                                />
                                <div className="flex items-center justify-between text-[11px] text-[#515f74]">
                                    <span>Không được trùng với mã ngành đã có.</span>
                                    <span className="font-mono font-semibold">
                                        {newMajorCode.trim().length}/10
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="new-major-name"
                                    className="text-xs font-bold text-[#0b1c30]"
                                >
                                    Tên ngành học <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="new-major-name"
                                    type="text"
                                    value={newMajorName}
                                    onChange={(e) => {
                                        setNewMajorName(e.target.value);
                                        if (createMajorError) setCreateMajorError(null);
                                    }}
                                    placeholder="Ví dụ: Trí tuệ nhân tạo"
                                    disabled={isCreatingMajor}
                                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00236f] text-xs font-medium text-[#0b1c30] outline-none"
                                />
                            </div>

                            {createMajorError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[16px]">
                                        error
                                    </span>
                                    <span>{createMajorError}</span>
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    disabled={isCreatingMajor}
                                    onClick={() => setIsCreateMajorOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#515f74] cursor-pointer disabled:opacity-40"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={
                                        isCreatingMajor ||
                                        !newMajorCode.trim() ||
                                        !newMajorName.trim()
                                    }
                                    className="px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <span
                                        className={`material-symbols-outlined text-[16px] ${
                                            isCreatingMajor ? "animate-spin" : ""
                                        }`}
                                    >
                                        {isCreatingMajor ? "progress_activity" : "check"}
                                    </span>
                                    <span>{isCreatingMajor ? "Đang tạo..." : "Tạo ngành học"}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Tạo Môn Học Mới */}
            {isCreateSubjectOpen && (
                <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-[19px]">
                                        menu_book
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-[#00236f]">
                                        Tạo môn học mới
                                    </h3>
                                    <p className="text-[11px] text-[#515f74]">
                                        Mã môn tự động chuyển in hoa (tối đa 10 ký tự)
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isCreatingSubject}
                                onClick={() => setIsCreateSubjectOpen(false)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                            >
                                <span className="material-symbols-outlined text-[20px]">close</span>
                            </button>
                        </div>

                        <form onSubmit={handleCreateSubject} className="p-5 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="new-subject-code"
                                    className="text-xs font-bold text-[#0b1c30]"
                                >
                                    Mã môn học <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="new-subject-code"
                                    type="text"
                                    value={newSubjectCode}
                                    onChange={(e) => {
                                        setNewSubjectCode(e.target.value.toUpperCase());
                                        if (createSubjectError) setCreateSubjectError(null);
                                    }}
                                    maxLength={10}
                                    placeholder="Ví dụ: AIL303M"
                                    autoFocus
                                    disabled={isCreatingSubject}
                                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00236f] text-sm font-mono font-bold text-[#0b1c30] outline-none uppercase"
                                />
                                <div className="flex items-center justify-between text-[11px] text-[#515f74]">
                                    <span>Không được trùng với mã môn đã có.</span>
                                    <span className="font-mono font-semibold">
                                        {newSubjectCode.trim().length}/10
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="new-subject-name"
                                    className="text-xs font-bold text-[#0b1c30]"
                                >
                                    Tên môn học <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="new-subject-name"
                                    type="text"
                                    value={newSubjectName}
                                    onChange={(e) => {
                                        setNewSubjectName(e.target.value);
                                        if (createSubjectError) setCreateSubjectError(null);
                                    }}
                                    placeholder="Ví dụ: Machine Learning"
                                    disabled={isCreatingSubject}
                                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00236f] text-xs font-medium text-[#0b1c30] outline-none"
                                />
                            </div>

                            {createSubjectError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[16px]">
                                        error
                                    </span>
                                    <span>{createSubjectError}</span>
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    disabled={isCreatingSubject}
                                    onClick={() => setIsCreateSubjectOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#515f74] cursor-pointer disabled:opacity-40"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={
                                        isCreatingSubject ||
                                        !newSubjectCode.trim() ||
                                        !newSubjectName.trim()
                                    }
                                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <span
                                        className={`material-symbols-outlined text-[16px] ${
                                            isCreatingSubject ? "animate-spin" : ""
                                        }`}
                                    >
                                        {isCreatingSubject ? "progress_activity" : "check"}
                                    </span>
                                    <span>{isCreatingSubject ? "Đang tạo..." : "Tạo môn học"}</span>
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
