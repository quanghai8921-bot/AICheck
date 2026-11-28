"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    AdminClassSchoolResponse,
    AdminTeacherResponse,
    assignClassesToTeacher,
    fetchAdminClasses,
    fetchAdminClassesByTeacher,
    fetchAdminTeachers,
} from "../../../../services/adminService";

const PAGE_SIZE = 10;

export default function AdminTeacherClassAssignmentPage() {
    const [allClasses, setAllClasses] = useState<AdminClassSchoolResponse[]>([]);
    const [teachers, setTeachers] = useState<AdminTeacherResponse[]>([]);

    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [totalTeachers, setTotalTeachers] = useState(0);

    const [teacherSearch, setTeacherSearch] = useState("");
    const [classSearch, setClassSearch] = useState("");

    const [selectedTeacher, setSelectedTeacher] = useState<AdminTeacherResponse | null>(null);
    const [initialAssignedIds, setInitialAssignedIds] = useState<Set<string>>(new Set());
    const [selectedClassIds, setSelectedClassIds] = useState<Set<string>>(new Set());

    const [isLoadingClasses, setIsLoadingClasses] = useState(true);
    const [isLoadingTeachers, setIsLoadingTeachers] = useState(true);
    const [isLoadingAssigned, setIsLoadingAssigned] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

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

    // 1. Tải toàn bộ danh sách lớp học (GET /api/v1/admin/classes)
    useEffect(() => {
        setIsLoadingClasses(true);
        fetchAdminClasses()
            .then((classList) => {
                setAllClasses(classList);
            })
            .catch((err) => {
                setErrorMessage(
                    err instanceof Error ? err.message : "Không thể tải danh sách lớp học."
                );
            })
            .finally(() => setIsLoadingClasses(false));
    }, []);

    // 2. Tải danh sách giảng viên có phân trang (GET /api/v1/admin/teachers)
    const loadTeachers = useCallback(async (targetPage: number) => {
        setIsLoadingTeachers(true);
        setErrorMessage(null);
        try {
            const res = await fetchAdminTeachers(targetPage, PAGE_SIZE);
            setTeachers(res.items);
            setPage(res.page);
            setTotalTeachers(res.totalElements);
            setTotalPages(res.totalPages);
            setSelectedTeacher((prev) => {
                if (prev && res.items.some((t) => t.userId === prev.userId)) {
                    return prev;
                }
                return res.items.length > 0 ? res.items[0] : null;
            });
        } catch (err) {
            setErrorMessage(
                err instanceof Error ? err.message : "Không thể tải danh sách giảng viên."
            );
            setTeachers([]);
        } finally {
            setIsLoadingTeachers(false);
        }
    }, []);

    useEffect(() => {
        loadTeachers(page);
    }, [page, loadTeachers]);

    // 3. Tải danh sách lớp đã gán của giảng viên đang chọn (GET /api/v1/admin/teachers/{teacherId}/classes)
    const loadAssignedClasses = useCallback(async (teacherId: string) => {
        setIsLoadingAssigned(true);
        setPanelError(null);
        try {
            const assigned = await fetchAdminClassesByTeacher(teacherId);
            const idSet = new Set(assigned.map((c) => c.classId));
            setInitialAssignedIds(idSet);
            setSelectedClassIds(new Set(idSet));
        } catch (err) {
            setPanelError(
                err instanceof Error
                    ? err.message
                    : "Không thể tải danh sách lớp của giảng viên."
            );
            setInitialAssignedIds(new Set());
            setSelectedClassIds(new Set());
        } finally {
            setIsLoadingAssigned(false);
        }
    }, []);

    useEffect(() => {
        if (selectedTeacher) {
            loadAssignedClasses(selectedTeacher.userId);
        } else {
            setInitialAssignedIds(new Set());
            setSelectedClassIds(new Set());
        }
    }, [selectedTeacher, loadAssignedClasses]);

    const visibleTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        if (!q) return teachers;
        return teachers.filter(
            (t) =>
                t.fullName.toLowerCase().includes(q) ||
                t.teacherCode.toLowerCase().includes(q) ||
                t.email.toLowerCase().includes(q) ||
                t.subjectCode.toLowerCase().includes(q) ||
                t.subjectName.toLowerCase().includes(q)
        );
    }, [teachers, teacherSearch]);

    const visibleClasses = useMemo(() => {
        const q = classSearch.trim().toLowerCase();
        if (!q) return allClasses;
        return allClasses.filter((c) => c.classCode.toLowerCase().includes(q));
    }, [allClasses, classSearch]);

    const hasUnsavedChanges = useMemo(() => {
        if (initialAssignedIds.size !== selectedClassIds.size) return true;
        for (const id of selectedClassIds) {
            if (!initialAssignedIds.has(id)) return true;
        }
        return false;
    }, [initialAssignedIds, selectedClassIds]);

    const toggleClass = (classId: string) => {
        setSelectedClassIds((prev) => {
            const next = new Set(prev);
            if (next.has(classId)) next.delete(classId);
            else next.add(classId);
            return next;
        });
    };

    const handleSelectAllVisibleClasses = () => {
        setSelectedClassIds((prev) => {
            const next = new Set(prev);
            visibleClasses.forEach((c) => next.add(c.classId));
            return next;
        });
    };

    const handleClearAllClasses = () => {
        setSelectedClassIds(new Set());
    };

    const handleResetChanges = () => {
        setSelectedClassIds(new Set(initialAssignedIds));
    };

    // 4. Lưu phân công lớp cho giảng viên (PUT /api/v1/admin/teachers/{teacherId}/classes)
    const handleSaveAssignment = async () => {
        if (!selectedTeacher || isSaving) return;
        setIsSaving(true);
        setPanelError(null);
        try {
            const res = await assignClassesToTeacher(
                selectedTeacher.userId,
                Array.from(selectedClassIds)
            );
            const updatedSet = new Set(res.classes.map((c) => c.classId));
            setInitialAssignedIds(updatedSet);
            setSelectedClassIds(new Set(updatedSet));
            setToast({
                type: "success",
                message: `Đã lưu phân công ${res.assignedCount} lớp cho giảng viên ${res.teacherCode} (${res.fullName || selectedTeacher.fullName})!`,
            });
        } catch (err) {
            const msg =
                err instanceof Error
                    ? err.message
                    : "Không thể lưu phân công lớp cho giảng viên.";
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
                                <span className="text-[#00236f]">Phân lớp giảng viên</span>
                            </nav>
                            <h1 className="text-2xl sm:text-3xl font-bold text-[#00236f] tracking-tight">
                                Phân Lớp Giảng Viên
                            </h1>
                            <p className="text-xs sm:text-sm text-[#515f74] mt-1">
                                Chọn giảng viên để xem các lớp học đang phụ trách và đồng bộ danh
                                sách lớp giảng dạy (quan hệ Teacher - ClassSchool).
                            </p>
                        </div>

                        <Link
                            href="/pages/admin/dashboard/classes"
                            className="px-4 py-2.5 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#00236f] border border-[#dce1ff] text-xs font-bold flex items-center gap-1.5 transition-colors w-fit"
                        >
                            <span className="material-symbols-outlined text-[17px]">class</span>
                            <span>Phân lớp sinh viên</span>
                        </Link>
                    </div>
                </section>

                {/* KPI Cards */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatCard
                        title="Tổng giảng viên"
                        value={String(totalTeachers)}
                        subtitle="Trong hệ thống AICheck"
                        icon="co_present"
                        iconBg="bg-[#eff4ff] text-[#00236f]"
                    />
                    <StatCard
                        title="Lớp học hiện có"
                        value={String(allClasses.length)}
                        subtitle="Lấy từ hệ thống ClassSchool"
                        icon="class"
                        iconBg="bg-sky-50 text-sky-700"
                    />
                    <StatCard
                        title="Lớp đang chọn cho GV"
                        value={String(selectedClassIds.size)}
                        subtitle={
                            selectedTeacher
                                ? `${selectedTeacher.teacherCode} • ${selectedTeacher.fullName}`
                                : "Chưa chọn giảng viên"
                        }
                        icon="task_alt"
                        iconBg="bg-emerald-50 text-emerald-700"
                    />
                </section>

                {/* Main 2-panel Workspace */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Panel: Teachers List */}
                    <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-bold text-[#00236f] flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-[18px]">
                                        groups
                                    </span>
                                    <span>Danh sách giảng viên</span>
                                </h2>
                                <p className="text-[11px] text-[#515f74] mt-0.5">
                                    Nhấn vào một giảng viên để xem và gán lớp học.
                                </p>
                            </div>

                            <div className="relative w-full sm:w-64">
                                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">
                                    search
                                </span>
                                <input
                                    type="text"
                                    value={teacherSearch}
                                    onChange={(e) => setTeacherSearch(e.target.value)}
                                    placeholder="Tìm tên, mã GV, môn..."
                                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0b1c30] focus:bg-white focus:border-[#00236f] outline-none"
                                />
                            </div>
                        </div>

                        {errorMessage && (
                            <div className="m-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between gap-2">
                                <span>{errorMessage}</span>
                                <button
                                    type="button"
                                    onClick={() => loadTeachers(page)}
                                    className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                                >
                                    Thử lại
                                </button>
                            </div>
                        )}

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-[#515f74]">
                                        <th className="p-3.5">Mã GV</th>
                                        <th className="p-3.5">Giảng viên</th>
                                        <th className="p-3.5">Môn phụ trách</th>
                                        <th className="p-3.5 text-right">Chọn</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {isLoadingTeachers ? (
                                        <tr>
                                            <td
                                                colSpan={4}
                                                className="p-10 text-center text-slate-400"
                                            >
                                                Đang tải danh sách giảng viên...
                                            </td>
                                        </tr>
                                    ) : visibleTeachers.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={4}
                                                className="p-10 text-center text-slate-400"
                                            >
                                                Không có giảng viên nào phù hợp.
                                            </td>
                                        </tr>
                                    ) : (
                                        visibleTeachers.map((teacher) => {
                                            const isSelected =
                                                selectedTeacher?.userId === teacher.userId;
                                            return (
                                                <tr
                                                    key={teacher.userId}
                                                    onClick={() => setSelectedTeacher(teacher)}
                                                    className={`transition-colors cursor-pointer ${
                                                        isSelected
                                                            ? "bg-[#eff4ff]"
                                                            : "hover:bg-[#f8f9ff]"
                                                    }`}
                                                >
                                                    <td className="p-3.5 font-mono font-bold text-[#00236f] whitespace-nowrap">
                                                        {teacher.teacherCode}
                                                    </td>
                                                    <td className="p-3.5">
                                                        <div className="font-bold text-[#0b1c30]">
                                                            {teacher.fullName}
                                                        </div>
                                                        <div className="text-[11px] text-[#515f74]">
                                                            {teacher.email}
                                                        </div>
                                                    </td>
                                                    <td className="p-3.5">
                                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#0b1c30] font-mono font-bold text-[11px]">
                                                            {teacher.subjectCode}
                                                        </span>
                                                        <div className="text-[11px] text-[#515f74] mt-0.5 line-clamp-1">
                                                            {teacher.subjectName}
                                                        </div>
                                                    </td>
                                                    <td className="p-3.5 text-right">
                                                        <span
                                                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                                                isSelected
                                                                    ? "bg-[#00236f] text-white"
                                                                    : "bg-slate-100 text-[#515f74]"
                                                            }`}
                                                        >
                                                            <span className="material-symbols-outlined text-[14px]">
                                                                {isSelected
                                                                    ? "check"
                                                                    : "chevron_right"}
                                                            </span>
                                                            <span>
                                                                {isSelected ? "Đang chọn" : "Gán lớp"}
                                                            </span>
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination */}
                        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                            <div className="text-[#515f74] font-medium">
                                Trang{" "}
                                <strong className="text-[#0b1c30]">
                                    {totalPages === 0 ? 0 : page + 1}
                                </strong>{" "}
                                / <strong className="text-[#0b1c30]">{totalPages}</strong> • Tổng{" "}
                                <strong className="text-[#00236f]">{totalTeachers}</strong> GV
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={page <= 0 || isLoadingTeachers}
                                    onClick={() => setPage((p) => Math.max(p - 1, 0))}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#0b1c30] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <span className="material-symbols-outlined text-[15px]">
                                        chevron_left
                                    </span>
                                    <span>Trước</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={page + 1 >= totalPages || isLoadingTeachers}
                                    onClick={() => setPage((p) => p + 1)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#0b1c30] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <span>Sau</span>
                                    <span className="material-symbols-outlined text-[15px]">
                                        chevron_right
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Right Panel: Assign Classes to Selected Teacher */}
                    <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col">
                        <div className="p-4 border-b border-slate-100">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-sm font-bold text-[#00236f] flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-[18px]">
                                        class
                                    </span>
                                    <span>Lớp học phụ trách</span>
                                </h2>
                                {hasUnsavedChanges && (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                        Chưa lưu thay đổi
                                    </span>
                                )}
                            </div>

                            {selectedTeacher ? (
                                <div className="mt-3 p-3 rounded-xl bg-[#f8f9ff] border border-[#dce1ff]/80">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-xs text-[#0b1c30]">
                                            {selectedTeacher.fullName}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-md bg-[#00236f] text-white font-mono font-bold text-[11px]">
                                            {selectedTeacher.teacherCode}
                                        </span>
                                    </div>
                                    <div className="text-[11px] text-[#515f74] mt-1">
                                        Môn:{" "}
                                        <strong className="text-[#0b1c30]">
                                            {selectedTeacher.subjectCode} -{" "}
                                            {selectedTeacher.subjectName}
                                        </strong>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-slate-400 mt-2">
                                    Chưa có giảng viên nào được chọn.
                                </p>
                            )}
                        </div>

                        <div className="p-4 flex flex-col gap-3">
                            {/* Filter & Bulk actions */}
                            <div className="flex flex-col gap-2">
                                <div className="relative">
                                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[17px]">
                                        search
                                    </span>
                                    <input
                                        type="text"
                                        value={classSearch}
                                        onChange={(e) => setClassSearch(e.target.value)}
                                        placeholder="Tìm mã lớp (VD: SE1901)..."
                                        disabled={!selectedTeacher || isLoadingClasses}
                                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0b1c30] focus:bg-white focus:border-[#00236f] outline-none disabled:opacity-50"
                                    />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={!selectedTeacher || visibleClasses.length === 0}
                                            onClick={handleSelectAllVisibleClasses}
                                            className="font-bold text-[#00236f] hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                            Chọn tất cả
                                        </button>
                                        <span className="text-slate-300">|</span>
                                        <button
                                            type="button"
                                            disabled={!selectedTeacher || selectedClassIds.size === 0}
                                            onClick={handleClearAllClasses}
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

                            {/* Class Checkboxes Grid */}
                            {isLoadingClasses || isLoadingAssigned ? (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    Đang tải danh sách lớp học...
                                </div>
                            ) : !selectedTeacher ? (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    Chọn một giảng viên bên trái để bắt đầu gán lớp.
                                </div>
                            ) : visibleClasses.length === 0 ? (
                                <div className="py-10 text-center text-xs text-slate-400">
                                    Không tìm thấy lớp học nào phù hợp.
                                </div>
                            ) : (
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
                                    {visibleClasses.map((cls) => {
                                        const checked = selectedClassIds.has(cls.classId);
                                        return (
                                            <button
                                                key={cls.classId}
                                                type="button"
                                                onClick={() => toggleClass(cls.classId)}
                                                className={`px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                                                    checked
                                                        ? "bg-[#eff4ff] border-[#00236f] text-[#00236f] shadow-xs"
                                                        : "bg-slate-50/70 border-slate-200 text-[#0b1c30] hover:bg-slate-100"
                                                }`}
                                            >
                                                <span className="font-mono font-bold text-xs truncate">
                                                    {cls.classCode}
                                                </span>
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
                                    {selectedClassIds.size}
                                </strong>{" "}
                                / {allClasses.length} lớp
                            </span>

                            <button
                                type="button"
                                disabled={
                                    !selectedTeacher ||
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
                                        : `Lưu phân công (${selectedClassIds.size} lớp)`}
                                </span>
                            </button>
                        </div>
                    </div>
                </section>
            </div>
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
