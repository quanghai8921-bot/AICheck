"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    AdminClassSchoolResponse,
    AdminMajorResponse,
    AdminStudentResponse,
    assignClassToStudents,
    createAdminClass,
    fetchAdminClasses,
    fetchAdminMajors,
    fetchAdminStudents,
    fetchAdminStudentsByMajor,
} from "../../../../services/adminService";

const PAGE_SIZE = 10;

export default function AdminClassAssignmentPage() {
    const [classes, setClasses] = useState<AdminClassSchoolResponse[]>([]);
    const [majors, setMajors] = useState<AdminMajorResponse[]>([]);
    const [students, setStudents] = useState<AdminStudentResponse[]>([]);

    const [selectedClassId, setSelectedClassId] = useState<string>("");
    const [selectedMajorId, setSelectedMajorId] = useState<string>("");
    const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(new Set());

    const [searchQuery, setSearchQuery] = useState("");
    const [onlyUnassigned, setOnlyUnassigned] = useState(false);

    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);

    const [isLoadingMeta, setIsLoadingMeta] = useState(true);
    const [isLoadingStudents, setIsLoadingStudents] = useState(true);
    const [isAssigning, setIsAssigning] = useState(false);
    const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
    const [newClassCode, setNewClassCode] = useState("");
    const [createClassError, setCreateClassError] = useState<string | null>(null);
    const [isCreatingClass, setIsCreatingClass] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [toast, setToast] = useState<{
        type: "info" | "success" | "error";
        message: string;
    } | null>(null);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    // Load danh sách lớp & danh sách ngành từ Backend
    useEffect(() => {
        setIsLoadingMeta(true);
        Promise.all([fetchAdminClasses(), fetchAdminMajors()])
            .then(([classList, majorList]) => {
                setClasses(classList);
                setMajors(majorList);
                if (classList.length > 0) {
                    setSelectedClassId(classList[0].classId);
                }
            })
            .catch((err) => {
                setErrorMessage(
                    err instanceof Error
                        ? err.message
                        : "Không thể tải danh sách lớp học và ngành học."
                );
            })
            .finally(() => setIsLoadingMeta(false));
    }, []);

    const loadStudents = useCallback(async (majorId: string, targetPage: number) => {
        setIsLoadingStudents(true);
        setErrorMessage(null);
        try {
            const res = majorId
                ? await fetchAdminStudentsByMajor(majorId, targetPage, PAGE_SIZE)
                : await fetchAdminStudents(targetPage, PAGE_SIZE);
            setStudents(res.items);
            setPage(res.page);
            setTotalElements(res.totalElements);
            setTotalPages(res.totalPages);
        } catch (err) {
            setErrorMessage(
                err instanceof Error ? err.message : "Không thể tải danh sách sinh viên."
            );
            setStudents([]);
        } finally {
            setIsLoadingStudents(false);
        }
    }, []);

    useEffect(() => {
        loadStudents(selectedMajorId, page);
    }, [selectedMajorId, page, loadStudents]);

    const visibleStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return students.filter((s) => {
            if (onlyUnassigned && s.classId) return false;
            if (!q) return true;
            return (
                s.fullName.toLowerCase().includes(q) ||
                s.studentCode.toLowerCase().includes(q) ||
                s.email.toLowerCase().includes(q) ||
                (s.classCode || "").toLowerCase().includes(q)
            );
        });
    }, [students, searchQuery, onlyUnassigned]);

    const selectedClassObj = useMemo(
        () => classes.find((c) => c.classId === selectedClassId) || null,
        [classes, selectedClassId]
    );

    const allVisibleSelected =
        visibleStudents.length > 0 &&
        visibleStudents.every((s) => selectedStudentIds.has(s.userId));

    const toggleSelectAll = () => {
        if (allVisibleSelected) {
            setSelectedStudentIds((prev) => {
                const next = new Set(prev);
                visibleStudents.forEach((s) => next.delete(s.userId));
                return next;
            });
        } else {
            setSelectedStudentIds((prev) => {
                const next = new Set(prev);
                visibleStudents.forEach((s) => next.add(s.userId));
                return next;
            });
        }
    };

    const toggleSelectOne = (userId: string) => {
        setSelectedStudentIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    };

    const handleOpenCreateClass = () => {
        setNewClassCode("");
        setCreateClassError(null);
        setIsCreateClassOpen(true);
    };

    const handleCreateClass = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newClassCode.trim().toUpperCase();
        if (!trimmed) {
            setCreateClassError("Mã lớp học không được để trống.");
            return;
        }
        if (trimmed.length > 10) {
            setCreateClassError("Mã lớp học không được vượt quá 10 ký tự.");
            return;
        }

        setIsCreatingClass(true);
        setCreateClassError(null);
        try {
            const created = await createAdminClass(trimmed);
            setClasses((prev) =>
                [...prev, created].sort((a, b) => a.classCode.localeCompare(b.classCode))
            );
            setSelectedClassId(created.classId);
            setIsCreateClassOpen(false);
            setNewClassCode("");
            setToast({
                type: "success",
                message: `Đã tạo lớp học ${created.classCode} thành công!`,
            });
        } catch (err) {
            setCreateClassError(
                err instanceof Error ? err.message : "Không thể tạo lớp học mới."
            );
        } finally {
            setIsCreatingClass(false);
        }
    };

    const handleAssignClass = async () => {
        if (!selectedClassObj || selectedStudentIds.size === 0 || isAssigning) return;
        setIsAssigning(true);
        try {
            const res = await assignClassToStudents(
                selectedClassObj.classId,
                Array.from(selectedStudentIds)
            );
            setSelectedStudentIds(new Set());
            setToast({
                type: "success",
                message: `Đã phân ${res.updatedCount} sinh viên vào lớp ${res.classCode} thành công!`,
            });
            await loadStudents(selectedMajorId, page);
        } catch (err) {
            setToast({
                type: "error",
                message:
                    err instanceof Error
                        ? err.message
                        : "Không thể gán lớp cho sinh viên.",
            });
        } finally {
            setIsAssigning(false);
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
                                <span className="text-[#00236f]">Phân lớp sinh viên</span>
                            </nav>
                            <h1 className="text-2xl sm:text-3xl font-bold text-[#00236f] tracking-tight">
                                Phân Lớp Sinh Viên
                            </h1>
                            <p className="text-xs sm:text-sm text-[#515f74] mt-1">
                                Chọn lớp học mục tiêu từ hệ thống, lọc danh sách sinh viên theo
                                ngành học và gán sinh viên vào lớp.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={handleOpenCreateClass}
                                className="px-4 py-2.5 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                            >
                                <span className="material-symbols-outlined text-[17px]">
                                    add_circle
                                </span>
                                <span>Tạo lớp mới</span>
                            </button>

                            <Link
                                href="/pages/admin/dashboard/users"
                                className="px-4 py-2.5 rounded-xl bg-[#eff4ff] hover:bg-[#dce9ff] text-[#00236f] border border-[#dce1ff] text-xs font-bold flex items-center gap-1.5 transition-colors w-fit"
                            >
                                <span className="material-symbols-outlined text-[17px]">group</span>
                                <span>Quản lý người dùng</span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* KPI Cards */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatCard
                        title="Lớp học hiện có"
                        value={classes.length}
                        subtitle="Lấy từ hệ thống ClassSchool"
                        icon="class"
                        iconBg="bg-[#eff4ff] text-[#00236f]"
                    />
                    <StatCard
                        title="Ngành học (Major)"
                        value={majors.length}
                        subtitle="Lọc sinh viên theo ngành"
                        icon="school"
                        iconBg="bg-sky-50 text-sky-700"
                    />
                    <StatCard
                        title="Sinh viên đang hiển thị"
                        value={totalElements}
                        subtitle={
                            selectedMajorId ? "Thuộc ngành đang lọc" : "Toàn bộ sinh viên hệ thống"
                        }
                        icon="assignment_ind"
                        iconBg="bg-emerald-50 text-emerald-700"
                    />
                </section>

                {/* Target Class + Filters */}
                <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5 flex flex-col gap-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-[#00236f] flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-[16px]">class</span>
                                <span>Lớp học cần phân (ClassSchool)</span>
                            </label>
                            <select
                                value={selectedClassId}
                                onChange={(e) => setSelectedClassId(e.target.value)}
                                disabled={isLoadingMeta}
                                className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold text-[#0b1c30] outline-none focus:border-[#00236f] cursor-pointer"
                            >
                                {classes.length === 0 ? (
                                    <option value="">
                                        {isLoadingMeta ? "Đang tải lớp học..." : "Chưa có lớp học nào"}
                                    </option>
                                ) : (
                                    classes.map((cls) => (
                                        <option key={cls.classId} value={cls.classId}>
                                            Lớp {cls.classCode}
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-bold text-[#00236f] flex items-center gap-1.5">
                                <span className="material-symbols-outlined text-[16px]">school</span>
                                <span>Lọc sinh viên theo ngành (Major)</span>
                            </label>
                            <select
                                value={selectedMajorId}
                                onChange={(e) => {
                                    setSelectedMajorId(e.target.value);
                                    setPage(0);
                                    setSelectedStudentIds(new Set());
                                }}
                                disabled={isLoadingMeta}
                                className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-bold text-[#0b1c30] outline-none focus:border-[#00236f] cursor-pointer"
                            >
                                <option value="">Tất cả ngành học</option>
                                {majors.map((m) => (
                                    <option key={m.majorId} value={m.majorId}>
                                        {m.majorCode} - {m.majorName}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Quick class pills */}
                    {classes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                            <span className="text-[11px] font-bold text-[#515f74] mr-1">
                                Chọn nhanh lớp:
                            </span>
                            {classes.map((cls) => {
                                const active = cls.classId === selectedClassId;
                                return (
                                    <button
                                        key={cls.classId}
                                        type="button"
                                        onClick={() => setSelectedClassId(cls.classId)}
                                        className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                                            active
                                                ? "bg-[#00236f] text-white border-[#00236f] shadow-xs"
                                                : "bg-slate-50 text-[#0b1c30] border-slate-200 hover:bg-[#eff4ff]"
                                        }`}
                                    >
                                        {cls.classCode}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Students Table */}
                <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3 flex-1">
                            <div className="relative flex-1 max-w-sm">
                                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                                    search
                                </span>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Tìm theo tên, MSSV, email, lớp..."
                                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0b1c30] focus:bg-white focus:border-[#00236f] outline-none"
                                />
                            </div>

                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#515f74] cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={onlyUnassigned}
                                    onChange={(e) => setOnlyUnassigned(e.target.checked)}
                                    className="accent-[#00236f] cursor-pointer"
                                />
                                <span>Chỉ hiện chưa xếp lớp</span>
                            </label>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={
                                    !selectedClassObj || selectedStudentIds.size === 0 || isAssigning
                                }
                                onClick={handleAssignClass}
                                className="px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span
                                    className={`material-symbols-outlined text-[17px] ${
                                        isAssigning ? "animate-spin" : ""
                                    }`}
                                >
                                    {isAssigning ? "progress_activity" : "playlist_add_check"}
                                </span>
                                <span>
                                    {isAssigning
                                        ? "Đang phân lớp..."
                                        : `Phân ${selectedStudentIds.size} SV vào lớp ${
                                              selectedClassObj ? selectedClassObj.classCode : "..."
                                          }`}
                                </span>
                            </button>
                        </div>
                    </div>

                    {errorMessage && (
                        <div className="m-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between gap-2">
                            <span>{errorMessage}</span>
                            <button
                                type="button"
                                onClick={() => loadStudents(selectedMajorId, page)}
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
                                    <th className="p-4 w-12 text-center">
                                        <input
                                            type="checkbox"
                                            checked={allVisibleSelected}
                                            onChange={toggleSelectAll}
                                            className="accent-[#00236f] cursor-pointer"
                                        />
                                    </th>
                                    <th className="p-4">MSSV</th>
                                    <th className="p-4">Họ và tên</th>
                                    <th className="p-4">Ngành học</th>
                                    <th className="p-4">Kỳ / Niên khóa</th>
                                    <th className="p-4">Lớp hiện tại</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {isLoadingStudents ? (
                                    <tr>
                                        <td colSpan={6} className="p-10 text-center text-slate-400">
                                            Đang tải danh sách sinh viên...
                                        </td>
                                    </tr>
                                ) : visibleStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="p-10 text-center text-slate-400">
                                            Không có sinh viên nào phù hợp.
                                        </td>
                                    </tr>
                                ) : (
                                    visibleStudents.map((sv) => {
                                        const checked = selectedStudentIds.has(sv.userId);
                                        return (
                                            <tr
                                                key={sv.userId}
                                                className={`transition-colors ${
                                                    checked
                                                        ? "bg-[#eff4ff]/60"
                                                        : "hover:bg-[#f8f9ff]"
                                                }`}
                                            >
                                                <td className="p-4 text-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => toggleSelectOne(sv.userId)}
                                                        className="accent-[#00236f] cursor-pointer"
                                                    />
                                                </td>
                                                <td className="p-4 font-mono font-bold text-[#00236f]">
                                                    {sv.studentCode}
                                                </td>
                                                <td className="p-4">
                                                    <div className="font-bold text-[#0b1c30]">
                                                        {sv.fullName}
                                                    </div>
                                                    <div className="text-[11px] text-[#515f74]">
                                                        {sv.email}
                                                    </div>
                                                </td>
                                                <td className="p-4">
                                                    <span className="font-semibold text-[#0b1c30]">
                                                        {sv.majorName}
                                                    </span>{" "}
                                                    <span className="text-slate-400 font-mono">
                                                        ({sv.majorCode})
                                                    </span>
                                                </td>
                                                <td className="p-4 text-[#515f74]">
                                                    Kỳ {sv.semester} • {sv.startYear}-{sv.endYear}
                                                </td>
                                                <td className="p-4">
                                                    {sv.classCode ? (
                                                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold text-[11px]">
                                                            {sv.classCode}
                                                        </span>
                                                    ) : (
                                                        <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold text-[11px]">
                                                            Chưa xếp lớp
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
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
                            <strong className="text-[#00236f]">{totalElements}</strong> sinh viên
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={page <= 0 || isLoadingStudents}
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
                                disabled={page + 1 >= totalPages || isLoadingStudents}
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

            {/* Modal Tạo Lớp Học Mới */}
            {isCreateClassOpen && (
                <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-xl bg-[#eff4ff] text-[#00236f] flex items-center justify-center">
                                    <span className="material-symbols-outlined text-[19px]">
                                        add_business
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-[#00236f]">
                                        Tạo lớp học mới
                                    </h3>
                                    <p className="text-[11px] text-[#515f74]">
                                        Mã lớp sẽ tự động chuyển sang chữ in hoa (tối đa 10 ký tự)
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isCreatingClass}
                                onClick={() => setIsCreateClassOpen(false)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                            >
                                <span className="material-symbols-outlined text-[20px]">close</span>
                            </button>
                        </div>

                        <form onSubmit={handleCreateClass} className="p-5 flex flex-col gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="new-class-code"
                                    className="text-xs font-bold text-[#0b1c30]"
                                >
                                    Mã lớp học <span className="text-red-500">*</span>
                                </label>
                                <input
                                    id="new-class-code"
                                    type="text"
                                    value={newClassCode}
                                    onChange={(e) => {
                                        setNewClassCode(e.target.value.toUpperCase());
                                        if (createClassError) setCreateClassError(null);
                                    }}
                                    maxLength={10}
                                    placeholder="Ví dụ: SE1905"
                                    autoFocus
                                    disabled={isCreatingClass}
                                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00236f] text-sm font-mono font-bold text-[#0b1c30] outline-none uppercase"
                                />
                                <div className="flex items-center justify-between text-[11px] text-[#515f74]">
                                    <span>Không được trùng với mã lớp đã có.</span>
                                    <span className="font-mono font-semibold">
                                        {newClassCode.trim().length}/10
                                    </span>
                                </div>
                            </div>

                            {createClassError && (
                                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[16px]">
                                        error
                                    </span>
                                    <span>{createClassError}</span>
                                </div>
                            )}

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    disabled={isCreatingClass}
                                    onClick={() => setIsCreateClassOpen(false)}
                                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#515f74] cursor-pointer disabled:opacity-40"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="submit"
                                    disabled={isCreatingClass || !newClassCode.trim()}
                                    className="px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <span
                                        className={`material-symbols-outlined text-[16px] ${
                                            isCreatingClass ? "animate-spin" : ""
                                        }`}
                                    >
                                        {isCreatingClass ? "progress_activity" : "check"}
                                    </span>
                                    <span>{isCreatingClass ? "Đang tạo..." : "Tạo lớp học"}</span>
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
    value: number;
    subtitle: string;
    icon: string;
    iconBg: string;
}) {
    return (
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between gap-4">
            <div>
                <div className="text-xs font-semibold text-[#515f74]">{title}</div>
                <div className="text-2xl font-bold text-[#0b1c30] mt-1">{value}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{subtitle}</div>
            </div>
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${iconBg}`}>
                <span className="material-symbols-outlined text-[24px]">{icon}</span>
            </div>
        </div>
    );
}
