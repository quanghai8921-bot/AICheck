"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Gender, ManagedUser, RoleName, UserStatus } from "./types";
import ImportUsersModal from "./ImportUsersModal";
import UserDetailModal from "./UserDetailModal";
import { decodeJwtPayload, getJwtFullName } from "@/app/utils/jwt";
import {
    AdminMajorResponse,
    AdminStudentResponse,
    AdminTeacherResponse,
    fetchAdminMajors,
    fetchAdminStudents,
    fetchAdminStudentsByMajor,
    fetchAdminTeachers,
    updateAdminUserStatus,
} from "../../../../services/adminService";

const PAGE_SIZE = 10;

type UserListTab = "STUDENT" | "TEACHER";

const ROLE_BADGE_MAP: Record<RoleName, { label: string; className: string; icon: string }> = {
    STUDENT: {
        label: "Sinh viên",
        className: "bg-[#e0f2fe] text-[#0369a1] border-sky-200",
        icon: "school",
    },
    TEACHER: {
        label: "Giảng viên",
        className: "bg-[#dcfce7] text-[#15803d] border-emerald-200",
        icon: "co_present",
    },
    ADMIN: {
        label: "Quản trị viên",
        className: "bg-[#f3e8ff] text-[#6b21a8] border-purple-200",
        icon: "admin_panel_settings",
    },
};

const STATUS_BADGE_MAP: Record<UserStatus, { label: string; className: string; dot: string }> = {
    ACTIVE: {
        label: "Hoạt động",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dot: "bg-emerald-500",
    },
    INACTIVE: {
        label: "Tạm ngưng",
        className: "bg-amber-50 text-amber-700 border-amber-200",
        dot: "bg-amber-500",
    },
    LOCKED: {
        label: "Đã khóa",
        className: "bg-red-50 text-red-700 border-red-200",
        dot: "bg-red-500",
    },
};

function normalizeStatus(status?: string): UserStatus {
    const upper = (status || "").toUpperCase();
    if (upper === "LOCKED" || upper === "INACTIVE" || upper === "ACTIVE") {
        return upper;
    }
    return "ACTIVE";
}

function normalizeGender(sex?: string): Gender {
    const upper = (sex || "").toUpperCase();
    if (upper === "FEMALE" || upper === "OTHER" || upper === "MALE") {
        return upper;
    }
    return "MALE";
}

function formatDateVN(dateTimeStr?: string): string {
    if (!dateTimeStr) return "---";
    const datePart = dateTimeStr.split(/[T ]/)[0];
    if (!datePart) return dateTimeStr;
    const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
        return `${match[3]}/${match[2]}/${match[1]}`;
    }
    return datePart;
}

function formatDateTimeVN(dateTimeStr?: string): string {
    if (!dateTimeStr) return "---";
    const match = dateTimeStr.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (match) {
        const seconds = match[6] ? `:${match[6]}` : "";
        return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}${seconds}`;
    }
    return dateTimeStr;
}

function mapStudentToManagedUser(item: AdminStudentResponse): ManagedUser {
    return {
        userId: item.userId,
        fullName: item.fullName,
        dateOfBirth: formatDateVN(item.dateOfBirth),
        phoneNumber: item.phoneNumber,
        email: item.email,
        sex: normalizeGender(item.sex),
        identificationCard: item.identificationCard,
        address: item.address,
        status: normalizeStatus(item.status),
        createdAt: formatDateTimeVN(item.createdAt),
        roleName: "STUDENT",
        student: {
            studentCode: item.studentCode,
            majorId: item.majorId,
            majorCode: item.majorCode,
            majorName: item.majorName,
            semester: item.semester,
            startYear: item.startYear,
            endYear: item.endYear,
            classCode: item.classCode || undefined,
        },
    };
}

function mapTeacherToManagedUser(item: AdminTeacherResponse): ManagedUser {
    return {
        userId: item.userId,
        fullName: item.fullName,
        dateOfBirth: formatDateVN(item.dateOfBirth),
        phoneNumber: item.phoneNumber,
        email: item.email,
        sex: normalizeGender(item.sex),
        identificationCard: item.identificationCard,
        address: item.address,
        status: normalizeStatus(item.status),
        createdAt: formatDateTimeVN(item.createdAt),
        roleName: "TEACHER",
        teacher: {
            teacherCode: item.teacherCode,
            subjectId: item.subjectId,
            subjectCode: item.subjectCode,
            subjectName: item.subjectName,
            experience: item.experience,
            startYear: item.startYear,
            endYear: item.endYear,
            classCodes: [],
        },
    };
}

export default function AdminUsersPage() {
    const [activeTab, setActiveTab] = useState<UserListTab>("STUDENT");
    const [page, setPage] = useState(0);
    const [totalPages, setTotalPages] = useState(0);
    const [totalElements, setTotalElements] = useState(0);

    const [totalStudents, setTotalStudents] = useState(0);
    const [totalTeachers, setTotalTeachers] = useState(0);

    const [users, setUsers] = useState<ManagedUser[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | UserStatus>("ALL");
    const [majors, setMajors] = useState<AdminMajorResponse[]>([]);
    const [selectedMajorId, setSelectedMajorId] = useState<string>("");

    const [isImportOpen, setIsImportOpen] = useState(false);
    const [detailUserId, setDetailUserId] = useState<string | null>(null);
    const [updatingStatusUserId, setUpdatingStatusUserId] = useState<string | null>(null);
    const [adminName, setAdminName] = useState<string>("Quản trị viên");

    useEffect(() => {
        if (typeof window === "undefined") return;
        const savedName = sessionStorage.getItem("fullName");
        if (savedName && !savedName.includes("@")) {
            setAdminName(savedName);
            return;
        }
        const token = sessionStorage.getItem("accessToken");
        if (token) {
            const jwtName = getJwtFullName(decodeJwtPayload(token));
            if (jwtName) setAdminName(jwtName);
        }
    }, []);

    const [toast, setToast] = useState<{
        type: "success" | "info" | "error";
        message: string;
    } | null>(null);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    const loadCurrentTab = useCallback(
        async (tab: UserListTab, targetPage: number, majorIdFilter: string = "") => {
            setIsLoading(true);
            setLoadError(null);
            try {
                if (tab === "STUDENT") {
                    const res = majorIdFilter
                        ? await fetchAdminStudentsByMajor(majorIdFilter, targetPage, PAGE_SIZE)
                        : await fetchAdminStudents(targetPage, PAGE_SIZE);
                    setUsers(res.items.map(mapStudentToManagedUser));
                    setPage(res.page);
                    setTotalElements(res.totalElements);
                    setTotalPages(res.totalPages);
                    if (!majorIdFilter) {
                        setTotalStudents(res.totalElements);
                    }
                } else {
                    const res = await fetchAdminTeachers(targetPage, PAGE_SIZE);
                    setUsers(res.items.map(mapTeacherToManagedUser));
                    setPage(res.page);
                    setTotalElements(res.totalElements);
                    setTotalPages(res.totalPages);
                    setTotalTeachers(res.totalElements);
                }
            } catch (err) {
                setLoadError(
                    err instanceof Error ? err.message : "Không thể tải danh sách người dùng."
                );
                setUsers([]);
            } finally {
                setIsLoading(false);
            }
        },
        []
    );

    // Load counts & majors on mount
    useEffect(() => {
        fetchAdminTeachers(0, 1)
            .then((res) => setTotalTeachers(res.totalElements))
            .catch(() => {});
        fetchAdminMajors()
            .then((list) => setMajors(list))
            .catch(() => {});
    }, []);

    // Fetch current tab whenever tab, page, or major filter changes
    useEffect(() => {
        loadCurrentTab(activeTab, page, selectedMajorId);
    }, [activeTab, page, selectedMajorId, loadCurrentTab]);

    const filteredUsers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return users.filter((u) => {
            if (statusFilter !== "ALL" && u.status !== statusFilter) return false;
            if (!q) return true;
            return (
                u.fullName.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.phoneNumber.toLowerCase().includes(q) ||
                u.identificationCard.toLowerCase().includes(q) ||
                (u.student?.studentCode || "").toLowerCase().includes(q) ||
                (u.student?.majorName || "").toLowerCase().includes(q) ||
                (u.student?.majorCode || "").toLowerCase().includes(q) ||
                (u.student?.classCode || "").toLowerCase().includes(q) ||
                (u.teacher?.teacherCode || "").toLowerCase().includes(q) ||
                (u.teacher?.subjectName || "").toLowerCase().includes(q) ||
                (u.teacher?.subjectCode || "").toLowerCase().includes(q)
            );
        });
    }, [users, searchQuery, statusFilter]);

    const detailUser = useMemo(
        () => users.find((u) => u.userId === detailUserId) || null,
        [users, detailUserId]
    );

    const handleSwitchTab = (tab: UserListTab) => {
        if (tab === activeTab) return;
        setActiveTab(tab);
        setPage(0);
        setSearchQuery("");
        setStatusFilter("ALL");
        setSelectedMajorId("");
    };

    const handleChangeRole = (userId: string, newRole: RoleName) => {
        setUsers((prev) =>
            prev.map((u) => (u.userId === userId ? { ...u, roleName: newRole } : u))
        );
        setToast({
            type: "info",
            message: `Vai trò hiển thị tạm đổi sang ${newRole} (chưa có API đổi vai trò).`,
        });
    };

    const handleChangeStatus = async (userId: string, newStatus: UserStatus) => {
        setUpdatingStatusUserId(userId);
        try {
            const res = await updateAdminUserStatus(userId, newStatus);
            setUsers((prev) =>
                prev.map((u) =>
                    u.userId === userId ? { ...u, status: res.status } : u
                )
            );
            setToast({
                type: "success",
                message:
                    res.status === "ACTIVE"
                        ? `Đã mở khóa tài khoản ${res.fullName} (ACTIVE trên DB & Keycloak).`
                        : `Đã chuyển ${res.fullName} sang ${res.status} (đã chặn đăng nhập & thu hồi session Keycloak).`,
            });
        } catch (err) {
            setToast({
                type: "error",
                message:
                    err instanceof Error
                        ? err.message
                        : "Không thể cập nhật trạng thái tài khoản.",
            });
        } finally {
            setUpdatingStatusUserId(null);
        }
    };

    const handleConfirmImport = (newUsers: ManagedUser[], targetRole: RoleName) => {
        setIsImportOpen(false);
        setToast({
            type: "success",
            message: `Import thành công ${newUsers.length} tài khoản ${targetRole} lên Keycloak & cơ sở dữ liệu!`,
        });

        if (targetRole === "STUDENT" || targetRole === "TEACHER") {
            if (activeTab === targetRole && page === 0) {
                loadCurrentTab(targetRole, 0, targetRole === "STUDENT" ? selectedMajorId : "");
            } else {
                setActiveTab(targetRole);
                setPage(0);
            }
        }
    };

    const activeTabLabel = activeTab === "STUDENT" ? "sinh viên" : "giảng viên";

    return (
        <div className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] antialiased">
            {/* Toast */}
            {toast && (
                <div
                    className={`fixed top-20 right-6 z-[110] px-4 py-3 rounded-xl shadow-xl border flex items-center gap-2.5 text-xs font-bold max-w-md ${toast.type === "error"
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
                {/* Admin Welcome Banner */}
                <section className="relative overflow-hidden bg-white p-5 md:p-6 rounded-2xl shadow-sm border border-slate-100">
                    <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#dce1ff]/35 blur-3xl pointer-events-none" />
                    <div className="absolute right-36 -bottom-16 w-44 h-44 rounded-full bg-[#6ffbbe]/20 blur-2xl pointer-events-none" />
                    <div className="relative z-10 flex items-center gap-4">
                        <div className="relative shrink-0">
                            <div className="w-14 h-14 rounded-2xl bg-[#00236f] text-white flex items-center justify-center shadow-md">
                                <span className="material-symbols-outlined text-[28px]">
                                    admin_panel_settings
                                </span>
                            </div>
                            <span
                                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#4edea3] ring-2 ring-white"
                                title="Đang trực tuyến"
                            />
                        </div>
                        <div>
                            <h2 className="text-xl sm:text-2xl font-bold text-[#00236f] tracking-tight">
                                Xin chào Quản trị viên, {adminName}
                            </h2>
                            <p className="text-xs sm:text-sm text-[#515f74] mt-0.5">
                                Chúc bạn một ngày làm việc hiệu quả trên hệ thống quản trị AICheck.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Top Hero / Banner */}
                <section className="relative w-full rounded-2xl bg-white p-6 shadow-sm overflow-hidden border border-slate-100">
                    <div className="absolute -right-20 -top-24 w-96 h-96 rounded-full bg-[#dce1ff]/35 blur-3xl pointer-events-none" />
                    <div className="absolute right-64 -bottom-20 w-80 h-80 rounded-full bg-[#6ffbbe]/20 blur-2xl pointer-events-none" />

                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                        <div className="flex flex-col max-w-2xl">
                            <nav
                                aria-label="Breadcrumb"
                                className="flex items-center gap-1 text-[#515f74] text-xs font-semibold mb-1.5"
                            >
                                <Link
                                    href="/pages/admin/dashboard/users"
                                    className="hover:text-[#00236f] transition-colors flex items-center gap-1"
                                >
                                    <span className="material-symbols-outlined text-[15px]">
                                        home
                                    </span>
                                    <span>Admin Dashboard</span>
                                </Link>
                                <span className="material-symbols-outlined text-[14px]">
                                    chevron_right
                                </span>
                                <span className="text-[#00236f]">Quản lý người dùng</span>
                            </nav>

                            <h1 className="text-2xl sm:text-3xl font-bold text-[#00236f] tracking-tight">
                                Quản Lý Người Dùng &amp; Phân Quyền
                            </h1>
                            <p className="text-xs sm:text-sm text-[#515f74] mt-1">
                                Quản lý danh sách Sinh viên, Giảng viên theo thời gian thực từ cơ
                                sở dữ liệu, khóa/mở khóa đồng bộ Keycloak và hỗ trợ import hàng
                                loạt từ file Excel{" "}
                                <span className="font-semibold text-[#00236f]">(.xlsx)</span>.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <button
                                type="button"
                                onClick={() => setIsImportOpen(true)}
                                className="px-5 py-2.5 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-[#00236f]/20 transition-all cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-[18px]">
                                    upload_file
                                </span>
                                <span>Import người dùng (.xlsx)</span>
                            </button>
                        </div>
                    </div>
                </section>

                {/* KPI Stats */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <StatCard
                        title="Tổng Sinh viên & Giảng viên"
                        value={totalStudents + totalTeachers}
                        subtitle="Tài khoản đang quản lý trên hệ thống"
                        icon="groups"
                        iconBg="bg-[#eff4ff] text-[#00236f]"
                    />
                    <StatCard
                        title="Sinh viên (STUDENT)"
                        value={totalStudents}
                        subtitle="Hồ sơ Student đồng bộ Keycloak"
                        icon="school"
                        iconBg="bg-sky-50 text-sky-700"
                    />
                    <StatCard
                        title="Giảng viên (TEACHER)"
                        value={totalTeachers}
                        subtitle="Hồ sơ Teacher đồng bộ Keycloak"
                        icon="co_present"
                        iconBg="bg-emerald-50 text-emerald-700"
                    />
                </section>

                {/* Filter, Search & Table Card */}
                <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        {/* Tab switcher: STUDENT vs TEACHER */}
                        <div className="flex items-center bg-slate-100 p-1 rounded-xl w-fit">
                            <button
                                type="button"
                                onClick={() => handleSwitchTab("STUDENT")}
                                className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${activeTab === "STUDENT"
                                        ? "bg-white text-[#00236f] shadow-xs"
                                        : "text-[#515f74] hover:text-[#0b1c30]"
                                    }`}
                            >
                                <span className="material-symbols-outlined text-[16px]">
                                    school
                                </span>
                                <span>Sinh viên ({totalStudents})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSwitchTab("TEACHER")}
                                className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${activeTab === "TEACHER"
                                        ? "bg-white text-[#00236f] shadow-xs"
                                        : "text-[#515f74] hover:text-[#0b1c30]"
                                    }`}
                            >
                                <span className="material-symbols-outlined text-[16px]">
                                    co_present
                                </span>
                                <span>Giảng viên ({totalTeachers})</span>
                            </button>
                        </div>

                        {/* Search & Status Filter */}
                        <div className="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
                            <div className="relative flex-1 max-w-sm">
                                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                                    search
                                </span>
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={`Tìm nhanh trong trang hiện tại...`}
                                    className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-[#0b1c30] focus:bg-white focus:border-[#00236f] focus:ring-2 focus:ring-[#dce9ff] outline-none transition-all"
                                />
                            </div>

                            {activeTab === "STUDENT" && (
                                <select
                                    value={selectedMajorId}
                                    onChange={(e) => {
                                        setSelectedMajorId(e.target.value);
                                        setPage(0);
                                    }}
                                    aria-label="Lọc theo ngành học"
                                    className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0b1c30] outline-none focus:border-[#00236f] cursor-pointer max-w-[230px]"
                                >
                                    <option value="">Tất cả ngành học</option>
                                    {majors.map((m) => (
                                        <option key={m.majorId} value={m.majorId}>
                                            {m.majorCode} - {m.majorName}
                                        </option>
                                    ))}
                                </select>
                            )}

                            <select
                                value={statusFilter}
                                onChange={(e) =>
                                    setStatusFilter(e.target.value as "ALL" | UserStatus)
                                }
                                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0b1c30] outline-none focus:border-[#00236f] cursor-pointer"
                            >
                                <option value="ALL">Mọi trạng thái</option>
                                <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
                                <option value="INACTIVE">Tạm ngưng (INACTIVE)</option>
                                <option value="LOCKED">Đã khóa (LOCKED)</option>
                            </select>

                            <button
                                type="button"
                                onClick={() => loadCurrentTab(activeTab, page, selectedMajorId)}
                                disabled={isLoading}
                                title="Tải lại danh sách"
                                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#00236f] transition-colors cursor-pointer disabled:opacity-50"
                            >
                                <span
                                    className={`material-symbols-outlined text-[18px] block ${isLoading ? "animate-spin" : ""
                                        }`}
                                >
                                    refresh
                                </span>
                            </button>
                        </div>
                    </div>

                    {loadError && (
                        <div className="m-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-[18px]">error</span>
                                <span>{loadError}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => loadCurrentTab(activeTab, page, selectedMajorId)}
                                className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 cursor-pointer"
                            >
                                Thử lại
                            </button>
                        </div>
                    )}

                    {/* Users Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-[#515f74]">
                                    <th className="p-4 w-14 text-center">STT</th>
                                    <th className="p-4">Người dùng</th>
                                    <th className="p-4">
                                        {activeTab === "STUDENT"
                                            ? "Hồ sơ Sinh viên"
                                            : "Hồ sơ Giảng viên"}
                                    </th>
                                    <th className="p-4">Vai trò</th>
                                    <th className="p-4">Trạng thái</th>
                                    <th className="p-4 text-right">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {isLoading ? (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="p-10 text-center text-slate-400 text-sm"
                                        >
                                            <div className="inline-flex items-center gap-2">
                                                <span className="material-symbols-outlined animate-spin text-[#00236f]">
                                                    progress_activity
                                                </span>
                                                <span>Đang tải danh sách {activeTabLabel}...</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredUsers.map((user, idx) => {
                                        const roleMeta = ROLE_BADGE_MAP[user.roleName];
                                        const statusMeta = STATUS_BADGE_MAP[user.status];
                                        const isUpdating = updatingStatusUserId === user.userId;
                                        const rowNumber = page * PAGE_SIZE + idx + 1;

                                        return (
                                            <tr
                                                key={user.userId}
                                                className="hover:bg-[#f8f9ff] transition-colors"
                                            >
                                                <td className="p-4 text-center font-mono font-bold text-slate-400">
                                                    {rowNumber}
                                                </td>
                                                <td className="p-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-9 h-9 rounded-full bg-[#eff4ff] text-[#00236f] border border-[#dce1ff] font-bold text-xs flex items-center justify-center shrink-0">
                                                            {user.fullName
                                                                .trim()
                                                                .split(/\s+/)
                                                                .slice(-2)
                                                                .map((w) => w[0])
                                                                .join("")
                                                                .toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <div className="font-bold text-[#0b1c30] text-sm">
                                                                {user.fullName}
                                                            </div>
                                                            <div className="text-[#515f74]">
                                                                {user.email}
                                                            </div>
                                                            <div className="text-[11px] text-slate-400 mt-0.5">
                                                                SĐT: {user.phoneNumber} • CCCD:{" "}
                                                                {user.identificationCard}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-4">
                                                    {user.roleName === "STUDENT" && user.student ? (
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 font-mono font-bold text-[11px]">
                                                                    {user.student.studentCode}
                                                                </span>
                                                                <span className="font-semibold text-[#0b1c30]">
                                                                    Kỳ {user.student.semester} • Khóa{" "}
                                                                    {user.student.startYear}-
                                                                    {user.student.endYear}
                                                                </span>
                                                            </div>
                                                            <div className="text-[11px] text-[#515f74]">
                                                                Ngành:{" "}
                                                                <strong>
                                                                    {user.student.majorName ||
                                                                        user.student.majorCode ||
                                                                        "---"}
                                                                </strong>
                                                                {user.student.majorCode &&
                                                                    user.student.majorName &&
                                                                    ` (${user.student.majorCode})`}
                                                                {user.student.classCode
                                                                    ? ` • Lớp ${user.student.classCode}`
                                                                    : " • Chưa xếp lớp"}
                                                            </div>
                                                        </div>
                                                    ) : user.roleName === "TEACHER" &&
                                                        user.teacher ? (
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-mono font-bold text-[11px]">
                                                                    {user.teacher.teacherCode}
                                                                </span>
                                                                <span className="font-semibold text-[#0b1c30]">
                                                                    {user.teacher.experience} tháng kinh nghiệm
                                                                </span>
                                                            </div>
                                                            <div className="text-[11px] text-[#515f74]">
                                                                Năm tham gia:{" "}
                                                                <strong>{user.teacher.startYear}</strong>{" "}
                                                                • Năm kết thúc:{" "}
                                                                <strong>
                                                                    {user.teacher.endYear ?? "Chưa có"}
                                                                </strong>
                                                            </div>
                                                            <div className="text-[11px] text-[#515f74]">
                                                                Môn:{" "}
                                                                <strong>
                                                                    {user.teacher.subjectName ||
                                                                        user.teacher.subjectCode ||
                                                                        "---"}
                                                                </strong>
                                                                {user.teacher.subjectCode &&
                                                                    user.teacher.subjectName &&
                                                                    ` (${user.teacher.subjectCode})`}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-500 italic">
                                                            Chưa bổ sung hồ sơ chi tiết
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-4">
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-bold ${roleMeta.className}`}
                                                    >
                                                        <span className="material-symbols-outlined text-[14px]">
                                                            {roleMeta.icon}
                                                        </span>
                                                        <span>{user.roleName}</span>
                                                    </span>
                                                </td>
                                                <td className="p-4">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${statusMeta.className}`}
                                                    >
                                                        <span
                                                            className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`}
                                                        />
                                                        <span>{statusMeta.label}</span>
                                                    </span>
                                                </td>
                                                <td className="p-4 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setDetailUserId(user.userId)
                                                            }
                                                            className="px-3 py-1.5 rounded-lg bg-[#eff4ff] hover:bg-[#dce9ff] text-[#00236f] font-bold text-[11px] transition-colors cursor-pointer"
                                                        >
                                                            Chi tiết
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={isUpdating}
                                                            onClick={() =>
                                                                handleChangeStatus(
                                                                    user.userId,
                                                                    user.status === "ACTIVE"
                                                                        ? "LOCKED"
                                                                        : "ACTIVE"
                                                                )
                                                            }
                                                            title={
                                                                user.status === "ACTIVE"
                                                                    ? "Khóa tài khoản (chặn đăng nhập Keycloak)"
                                                                    : "Mở khóa tài khoản (cho phép đăng nhập lại)"
                                                            }
                                                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${user.status !== "ACTIVE"
                                                                    ? "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                                                    : "border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 hover:border-red-200"
                                                                }`}
                                                        >
                                                            <span
                                                                className={`material-symbols-outlined text-[16px] block ${isUpdating ? "animate-spin" : ""
                                                                    }`}
                                                            >
                                                                {isUpdating
                                                                    ? "progress_activity"
                                                                    : user.status !== "ACTIVE"
                                                                        ? "lock_open"
                                                                        : "lock"}
                                                            </span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                                {!isLoading && filteredUsers.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="p-10 text-center text-slate-400 text-sm"
                                        >
                                            Không có {activeTabLabel} nào phù hợp.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Simple Pagination Bar */}
                    <div className="px-4 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                        <div className="text-[#515f74] font-medium">
                            Trang{" "}
                            <strong className="text-[#0b1c30]">
                                {totalPages === 0 ? 0 : page + 1}
                            </strong>{" "}
                            / <strong className="text-[#0b1c30]">{totalPages}</strong> • Tổng{" "}
                            <strong className="text-[#00236f]">{totalElements}</strong>{" "}
                            {activeTabLabel}
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={page <= 0 || isLoading}
                                onClick={() => setPage((p) => Math.max(p - 1, 0))}
                                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#0b1c30] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <span className="material-symbols-outlined text-[16px]">
                                    chevron_left
                                </span>
                                <span>Trang trước</span>
                            </button>
                            <button
                                type="button"
                                disabled={page + 1 >= totalPages || isLoading}
                                onClick={() => setPage((p) => p + 1)}
                                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[#0b1c30] font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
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

            {/* Modals */}
            <ImportUsersModal
                isOpen={isImportOpen}
                initialRole={activeTab}
                existingUsers={users}
                onClose={() => setIsImportOpen(false)}
                onConfirmImport={handleConfirmImport}
            />

            <UserDetailModal
                user={detailUser}
                isUpdatingStatus={detailUser ? updatingStatusUserId === detailUser.userId : false}
                onClose={() => setDetailUserId(null)}
                onChangeRole={handleChangeRole}
                onChangeStatus={handleChangeStatus}
            />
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
                <div className="text-2xl font-extrabold text-[#0b1c30] mt-1">{value}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{subtitle}</div>
            </div>
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${iconBg}`}>
                <span className="material-symbols-outlined text-[24px]">{icon}</span>
            </div>
        </div>
    );
}
