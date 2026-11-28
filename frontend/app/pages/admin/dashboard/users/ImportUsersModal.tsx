"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ManagedUser, ParsedImportRow, RoleName } from "./types";
import {
    formatCurrentTimestamp,
    parseUsersXlsxFile,
} from "./xlsxUtils";
import {
    importStudentsExcel,
    importTeachersExcel,
} from "../../../../services/adminService";

interface ImportUsersModalProps {
    isOpen: boolean;
    initialRole?: RoleName;
    existingUsers: ManagedUser[];
    onClose: () => void;
    onConfirmImport: (newUsers: ManagedUser[], targetRole: RoleName) => void;
}

const ROLE_TABS: Array<{
    role: RoleName;
    label: string;
    shortLabel: string;
    icon: string;
    accentBadge: string;
}> = [
        {
            role: "STUDENT",
            label: "Import Sinh viên",
            shortLabel: "STUDENT",
            icon: "school",
            accentBadge: "bg-sky-50 text-sky-700 border-sky-200",
        },
        {
            role: "TEACHER",
            label: "Import Giảng viên",
            shortLabel: "TEACHER",
            icon: "co_present",
            accentBadge: "bg-emerald-50 text-emerald-700 border-emerald-200",
        },
        {
            role: "ADMIN",
            label: "Import Quản trị viên",
            shortLabel: "ADMIN",
            icon: "admin_panel_settings",
            accentBadge: "bg-purple-50 text-purple-700 border-purple-200",
        },
    ];

function generateUuid(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

function truncateUuid(id?: string): string {
    if (!id) return "---";
    return id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
}

export default function ImportUsersModal({
    isOpen,
    initialRole = "STUDENT",
    existingUsers,
    onClose,
    onConfirmImport,
}: ImportUsersModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [activeRoleTab, setActiveRoleTab] = useState<RoleName>(initialRole);
    const [step, setStep] = useState<1 | 2>(1);
    const [isDragging, setIsDragging] = useState(false);
    const [fileName, setFileName] = useState<string>("");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [parseError, setParseError] = useState<string | null>(null);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [isParsing, setIsParsing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [backendValidated, setBackendValidated] = useState(false);

    const [rows, setRows] = useState<ParsedImportRow[]>([]);
    const [previewFilter, setPreviewFilter] = useState<"ALL" | "VALID" | "INVALID">("ALL");

    useEffect(() => {
        if (isOpen) {
            setActiveRoleTab(initialRole);
        }
    }, [isOpen, initialRole]);

    const currentTabMeta = useMemo(
        () => ROLE_TABS.find((t) => t.role === activeRoleTab) || ROLE_TABS[0],
        [activeRoleTab]
    );

    const stats = useMemo(() => {
        const total = rows.length;
        const valid = rows.filter((r) => r.errors.length === 0).length;
        const invalid = total - valid;
        const selected = rows.filter((r) => r.selected && r.errors.length === 0).length;
        return { total, valid, invalid, selected };
    }, [rows]);

    const visibleRows = useMemo(() => {
        if (previewFilter === "VALID") return rows.filter((r) => r.errors.length === 0);
        if (previewFilter === "INVALID") return rows.filter((r) => r.errors.length > 0);
        return rows;
    }, [rows, previewFilter]);

    if (!isOpen) return null;

    const resetUploadState = () => {
        setStep(1);
        setFileName("");
        setSelectedFile(null);
        setParseError(null);
        setSubmitError(null);
        setIsSubmitting(false);
        setBackendValidated(false);
        setRows([]);
        setPreviewFilter("ALL");
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const mergeBackendRowErrors = (
        baseRows: ParsedImportRow[],
        apiErrors: Array<{ rowNumber: number; field: string; value: string; message: string }>
    ): ParsedImportRow[] => {
        const errorsByRow = new Map<number, string[]>();
        apiErrors.forEach((err) => {
            const label = err.field ? `[${err.field}] ${err.message}` : err.message;
            const list = errorsByRow.get(err.rowNumber) || [];
            list.push(label);
            errorsByRow.set(err.rowNumber, list);
        });

        return baseRows.map((row) => {
            const rowErrs = errorsByRow.get(row.rowNumber) || [];
            return {
                ...row,
                errors: rowErrs,
                selected: rowErrs.length === 0,
            };
        });
    };

    const handleSwitchRoleTab = (role: RoleName) => {
        if (role === activeRoleTab || isParsing || isSubmitting) return;
        setActiveRoleTab(role);
        resetUploadState();
    };

    const handleClose = () => {
        if (isSubmitting) return;
        resetUploadState();
        onClose();
    };

    const processFile = async (file: File) => {
        setParseError(null);
        setSubmitError(null);
        const lower = file.name.toLowerCase();
        const isBackendRole = activeRoleTab === "STUDENT" || activeRoleTab === "TEACHER";

        if (isBackendRole && !lower.endsWith(".xlsx")) {
            setParseError("API chỉ chấp nhận file Excel định dạng .xlsx.");
            return;
        }
        if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls")) {
            setParseError("Vui lòng chọn file định dạng Excel (.xlsx hoặc .xls).");
            return;
        }

        setIsParsing(true);
        try {
            const parsed = await parseUsersXlsxFile(
                file,
                activeRoleTab,
                isBackendRole ? [] : existingUsers
            );

            if (isBackendRole) {
                const dryRunResult =
                    activeRoleTab === "STUDENT"
                        ? await importStudentsExcel(file, true)
                        : await importTeachersExcel(file, true);

                if (dryRunResult.ok) {
                    const cleanRows = parsed.map((r) => ({ ...r, errors: [], selected: true }));
                    setSelectedFile(file);
                    setFileName(file.name);
                    setRows(cleanRows);
                    setBackendValidated(true);
                    setStep(2);
                    return;
                }

                if (dryRunResult.status === 422 && dryRunResult.data) {
                    const merged = mergeBackendRowErrors(parsed, dryRunResult.data.errors || []);
                    setSelectedFile(file);
                    setFileName(file.name);
                    setRows(merged);
                    setBackendValidated(true);
                    setStep(2);
                    return;
                }

                setParseError(
                    dryRunResult.errorMessage || "Không thể kiểm tra file với máy chủ."
                );
                return;
            }

            setSelectedFile(file);
            setFileName(file.name);
            setRows(parsed);
            setBackendValidated(false);
            setStep(2);
        } catch (err) {
            setParseError(
                err instanceof Error ? err.message : "Không thể đọc nội dung file Excel."
            );
        } finally {
            setIsParsing(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) processFile(file);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) processFile(file);
    };

    const handleToggleRow = (rowNumber: number) => {
        setRows((prev) =>
            prev.map((r) =>
                r.rowNumber === rowNumber && r.errors.length === 0
                    ? { ...r, selected: !r.selected }
                    : r
            )
        );
    };

    const handleToggleAllValid = () => {
        const allValidSelected =
            stats.valid > 0 && rows.filter((r) => r.errors.length === 0).every((r) => r.selected);
        setRows((prev) =>
            prev.map((r) =>
                r.errors.length === 0 ? { ...r, selected: !allValidSelected } : r
            )
        );
    };

    const handleConfirm = async () => {
        const nowStr = formatCurrentTimestamp();
        const isBackendRole = activeRoleTab === "STUDENT" || activeRoleTab === "TEACHER";

        if (isBackendRole) {
            if (!selectedFile || stats.invalid > 0 || stats.total === 0 || isSubmitting) return;
            setIsSubmitting(true);
            setSubmitError(null);

            try {
                if (activeRoleTab === "STUDENT") {
                    const result = await importStudentsExcel(selectedFile, false);
                    if (result.ok && result.data) {
                        const idByEmail = new Map(
                            (result.data.importedStudents || []).map((item) => [
                                item.email.trim().toLowerCase(),
                                item.studentId,
                            ])
                        );
                        const newUsers: ManagedUser[] = rows.map((r) => ({
                            userId: idByEmail.get(r.email.trim().toLowerCase()) || generateUuid(),
                            fullName: r.fullName,
                            dateOfBirth: r.dateOfBirth,
                            phoneNumber: r.phoneNumber,
                            email: r.email,
                            sex: r.sex,
                            identificationCard: r.identificationCard,
                            address: r.address,
                            status: "ACTIVE",
                            createdAt: nowStr,
                            roleName: "STUDENT",
                            student: {
                                studentCode: r.studentCode || "",
                                majorId: r.majorId || "",
                                semester: r.semester || 1,
                                startYear: r.startYear || new Date().getFullYear(),
                                endYear: r.endYear || new Date().getFullYear() + 4,
                            },
                        }));
                        onConfirmImport(newUsers, "STUDENT");
                        resetUploadState();
                        return;
                    }

                    if (result.status === 422 && result.data) {
                        setRows((prev) => mergeBackendRowErrors(prev, result.data?.errors || []));
                    }
                    setSubmitError(result.errorMessage || "Import sinh viên thất bại.");
                    return;
                }

                // TEACHER
                const result = await importTeachersExcel(selectedFile, false);
                if (result.ok && result.data) {
                    const idByEmail = new Map(
                        (result.data.importedTeachers || []).map((item) => [
                            item.email.trim().toLowerCase(),
                            item.teacherId,
                        ])
                    );
                    const newUsers: ManagedUser[] = rows.map((r) => ({
                        userId: idByEmail.get(r.email.trim().toLowerCase()) || generateUuid(),
                        fullName: r.fullName,
                        dateOfBirth: r.dateOfBirth,
                        phoneNumber: r.phoneNumber,
                        email: r.email,
                        sex: r.sex,
                        identificationCard: r.identificationCard,
                        address: r.address,
                        status: "ACTIVE",
                        createdAt: nowStr,
                        roleName: "TEACHER",
                        teacher: {
                            teacherCode: r.teacherCode || "",
                            subjectId: r.subjectId || "",
                            experience: r.experience ?? 0,
                            startYear: r.startYear || new Date().getFullYear(),
                            endYear: r.endYear ?? null,
                            classCodes: [],
                        },
                    }));
                    onConfirmImport(newUsers, "TEACHER");
                    resetUploadState();
                    return;
                }

                if (result.status === 422 && result.data) {
                    setRows((prev) => mergeBackendRowErrors(prev, result.data?.errors || []));
                }
                setSubmitError(result.errorMessage || "Import giảng viên thất bại.");
                return;
            } finally {
                setIsSubmitting(false);
            }
        }

        const validSelected = rows.filter((r) => r.selected && r.errors.length === 0);
        if (validSelected.length === 0) return;

        const newUsers: ManagedUser[] = validSelected.map((r) => ({
            userId: generateUuid(),
            fullName: r.fullName,
            dateOfBirth: r.dateOfBirth,
            phoneNumber: r.phoneNumber,
            email: r.email,
            sex: r.sex,
            identificationCard: r.identificationCard,
            address: r.address,
            status: "ACTIVE",
            createdAt: nowStr,
            roleName: activeRoleTab,
        }));

        onConfirmImport(newUsers, activeRoleTab);
        resetUploadState();
    };

    return (
        <div className="fixed inset-0 z-[100] bg-[#0b1c30]/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-[#f8f9ff]">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#00236f] text-white flex items-center justify-center shadow-xs">
                            <span className="material-symbols-outlined text-[22px]">upload_file</span>
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#00236f] leading-tight">
                                Import Người Dùng Theo Vai Trò (.xlsx)
                            </h2>
                            <p className="text-xs text-[#515f74]">
                                {step === 1
                                    ? "Chọn tab Role tương ứng với danh sách Excel để tự động gắn roleId, lưu DB và đăng ký Keycloak"
                                    : `Xem trước danh sách ${currentTabMeta.shortLabel} từ "${fileName}" trước khi lưu DB & đồng bộ Keycloak`}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[22px]">close</span>
                    </button>
                </div>

                {/* Role Import Tabs */}
                <div className="px-6 pt-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                        {ROLE_TABS.map((tab) => {
                            const active = activeRoleTab === tab.role;
                            return (
                                <button
                                    key={tab.role}
                                    type="button"
                                    onClick={() => handleSwitchRoleTab(tab.role)}
                                    className={`px-4 py-2.5 rounded-t-xl text-xs font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${active
                                            ? "border-[#00236f] text-[#00236f] bg-[#eff4ff]/70"
                                            : "border-transparent text-[#515f74] hover:text-[#0b1c30] hover:bg-slate-50"
                                        }`}
                                >
                                    <span className="material-symbols-outlined text-[18px]">
                                        {tab.icon}
                                    </span>
                                    <span>{tab.label}</span>
                                    <span
                                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono border ${active
                                                ? tab.accentBadge
                                                : "bg-slate-100 text-slate-500 border-slate-200"
                                            }`}
                                    >
                                        {tab.shortLabel}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Modal Body */}
                <div className="flex-1 overflow-y-auto p-6">
                    {step === 1 ? (
                        <div className="flex flex-col gap-5">
                            {/* Dropzone */}
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`rounded-2xl border-2 border-dashed p-10 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-3 ${isDragging
                                        ? "border-[#00236f] bg-[#eff4ff]"
                                        : "border-slate-300 bg-slate-50/70 hover:border-[#00236f] hover:bg-[#eff4ff]/40"
                                    }`}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".xlsx,.xls"
                                    className="hidden"
                                    onChange={handleFileChange}
                                />
                                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-slate-200 flex items-center justify-center text-[#00236f]">
                                    <span className="material-symbols-outlined text-[30px]">
                                        {isParsing ? "progress_activity" : "cloud_upload"}
                                    </span>
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-[#0b1c30]">
                                        {isParsing
                                            ? `Đang phân tích danh sách ${currentTabMeta.shortLabel} từ file Excel...`
                                            : `Kéo thả file danh sách ${currentTabMeta.shortLabel} (.xlsx) vào đây hoặc bấm để chọn`}
                                    </p>
                                    <p className="text-xs text-[#515f74] mt-1">
                                        Hỗ trợ ngày sinh{" "}
                                        <code className="font-mono font-semibold">DD/MM/YYYY</code> • Tự
                                        động kiểm tra trùng Email, SĐT, CCCD, Mã SV/GV và định dạng UUID
                                    </p>
                                </div>
                            </div>

                            {parseError && (
                                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[18px]">error</span>
                                    <span>{parseError}</span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-4">
                            {/* Summary + Auto Defaults Banner */}
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#f8f9ff] p-4 rounded-xl border border-slate-200">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewFilter("ALL")}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${previewFilter === "ALL"
                                                ? "bg-[#00236f] text-white"
                                                : "bg-white text-slate-600 border border-slate-200"
                                            }`}
                                    >
                                        Tất cả ({stats.total})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPreviewFilter("VALID")}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${previewFilter === "VALID"
                                                ? "bg-emerald-700 text-white"
                                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                            }`}
                                    >
                                        Hợp lệ ({stats.valid})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPreviewFilter("INVALID")}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${previewFilter === "INVALID"
                                                ? "bg-red-600 text-white"
                                                : "bg-red-50 text-red-700 border border-red-200"
                                            }`}
                                    >
                                        Có lỗi ({stats.invalid})
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                    <span
                                        className={`px-2.5 py-1 rounded-lg border font-bold ${currentTabMeta.accentBadge}`}
                                    >
                                        Role gắn tự động: {activeRoleTab}
                                    </span>
                                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                        Status: ACTIVE
                                    </span>
                                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 font-semibold">
                                        {backendValidated
                                            ? "Đã kiểm tra DB & Keycloak (dryRun)"
                                            : "ID: Auto UUID + Keycloak Sync"}
                                    </span>
                                </div>
                            </div>

                            {submitError && (
                                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                                    <span className="material-symbols-outlined text-[18px]">error</span>
                                    <span>{submitError}</span>
                                </div>
                            )}

                            {(activeRoleTab === "STUDENT" || activeRoleTab === "TEACHER") &&
                                stats.invalid > 0 && (
                                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2">
                                        <span className="material-symbols-outlined text-[18px]">
                                            warning
                                        </span>
                                        <span>
                                            Hệ thống áp dụng cơ chế <strong>all-or-nothing</strong>: có{" "}
                                            <strong>{stats.invalid}</strong> dòng lỗi nên chưa thể import.
                                            Vui lòng sửa các dòng lỗi trong file Excel rồi chọn lại file.
                                        </span>
                                    </div>
                                )}

                            {/* Preview Table */}
                            <div className="border border-slate-200 rounded-xl overflow-x-auto">
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-200 text-[#515f74] uppercase text-[11px] font-bold">
                                            <th className="p-3 w-10 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        stats.valid > 0 &&
                                                        stats.selected === stats.valid
                                                    }
                                                    onChange={handleToggleAllValid}
                                                    className="accent-[#00236f] cursor-pointer"
                                                    title="Chọn/Bỏ chọn tất cả dòng hợp lệ"
                                                />
                                            </th>
                                            <th className="p-3 w-14">Dòng</th>
                                            <th className="p-3">Thông tin User</th>
                                            {activeRoleTab === "STUDENT" && (
                                                <th className="p-3">Thông tin Student</th>
                                            )}
                                            {activeRoleTab === "TEACHER" && (
                                                <th className="p-3">Thông tin Teacher</th>
                                            )}
                                            <th className="p-3">Tự động gán</th>
                                            <th className="p-3">Kiểm tra dữ liệu</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {visibleRows.map((row) => {
                                            const isValid = row.errors.length === 0;
                                            return (
                                                <tr
                                                    key={row.rowNumber}
                                                    className={
                                                        isValid
                                                            ? "hover:bg-slate-50/70"
                                                            : "bg-red-50/40 hover:bg-red-50/70"
                                                    }
                                                >
                                                    <td className="p-3 text-center">
                                                        <input
                                                            type="checkbox"
                                                            disabled={!isValid}
                                                            checked={row.selected && isValid}
                                                            onChange={() =>
                                                                handleToggleRow(row.rowNumber)
                                                            }
                                                            className="accent-[#00236f] cursor-pointer disabled:cursor-not-allowed"
                                                        />
                                                    </td>
                                                    <td className="p-3 font-mono font-bold text-slate-500">
                                                        #{row.rowNumber}
                                                    </td>
                                                    <td className="p-3">
                                                        <div className="font-bold text-[#0b1c30]">
                                                            {row.fullName || (
                                                                <span className="text-red-500 italic">
                                                                    (Trống)
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[#515f74]">{row.email}</div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5">
                                                            SĐT: {row.phoneNumber || "---"} • CCCD:{" "}
                                                            {row.identificationCard || "---"} • NS:{" "}
                                                            {row.dateOfBirth || "---"} • {row.sex}
                                                        </div>
                                                    </td>

                                                    {activeRoleTab === "STUDENT" && (
                                                        <td className="p-3 text-[#515f74]">
                                                            <div className="flex flex-col gap-0.5">
                                                                <span>
                                                                    Mã SV:{" "}
                                                                    <strong className="font-mono text-[#0b1c30]">
                                                                        {row.studentCode || "---"}
                                                                    </strong>{" "}
                                                                    • Kỳ{" "}
                                                                    <strong>{row.semester ?? "---"}</strong>
                                                                </span>
                                                                <span
                                                                    className="text-[11px] font-mono"
                                                                    title={row.majorId}
                                                                >
                                                                    majorId: {truncateUuid(row.majorId)}
                                                                </span>
                                                                <span className="text-[11px]">
                                                                    Khóa: {row.startYear ?? "?"} -{" "}
                                                                    {row.endYear ?? "?"}
                                                                </span>
                                                            </div>
                                                        </td>
                                                    )}

                                                    {activeRoleTab === "TEACHER" && (
                                                        <td className="p-3 text-[#515f74]">
                                                            <div className="flex flex-col gap-0.5">
                                                                <span>
                                                                    Mã GV:{" "}
                                                                    <strong className="font-mono text-[#0b1c30]">
                                                                        {row.teacherCode || "---"}
                                                                    </strong>{" "}
                                                                    • KN:{" "}
                                                                    <strong>
                                                                        {row.experience ?? "---"} tháng
                                                                    </strong>
                                                                </span>
                                                                <span
                                                                    className="text-[11px] font-mono"
                                                                    title={row.subjectId}
                                                                >
                                                                    subjectId: {truncateUuid(row.subjectId)}
                                                                </span>
                                                                <span className="text-[11px]">
                                                                    Năm tham gia: {row.startYear ?? "?"} • Năm
                                                                    kết thúc: {row.endYear ?? "Chưa có"}
                                                                </span>
                                                            </div>
                                                        </td>
                                                    )}

                                                    <td className="p-3">
                                                        <div className="flex flex-col gap-1 text-[11px]">
                                                            <span
                                                                className={`inline-flex w-fit px-2 py-0.5 rounded-md border font-bold ${currentTabMeta.accentBadge}`}
                                                            >
                                                                {activeRoleTab}
                                                            </span>
                                                            <span className="text-emerald-700 font-semibold">
                                                                ACTIVE • Auto UUID
                                                            </span>
                                                        </div>
                                                    </td>

                                                    <td className="p-3">
                                                        {isValid ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                                                                <span className="material-symbols-outlined text-[14px]">
                                                                    check_circle
                                                                </span>
                                                                Hợp lệ
                                                            </span>
                                                        ) : (
                                                            <div className="flex flex-col gap-1">
                                                                {row.errors.map((err, idx) => (
                                                                    <span
                                                                        key={idx}
                                                                        className="inline-flex items-center gap-1 text-[11px] text-red-600 font-medium"
                                                                    >
                                                                        <span className="material-symbols-outlined text-[13px] shrink-0">
                                                                            error
                                                                        </span>
                                                                        <span>{err}</span>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {visibleRows.length === 0 && (
                                            <tr>
                                                <td
                                                    colSpan={activeRoleTab === "ADMIN" ? 5 : 6}
                                                    className="p-8 text-center text-slate-400 italic"
                                                >
                                                    Không có dòng dữ liệu nào phù hợp với bộ lọc hiện tại.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3">
                    <div>
                        {step === 2 && (
                            <button
                                type="button"
                                onClick={resetUploadState}
                                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                                <span className="material-symbols-outlined text-[16px]">
                                    arrow_back
                                </span>
                                <span>Chọn file khác</span>
                            </button>
                        )}
                    </div>
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
                        >
                            Hủy bỏ
                        </button>
                        {step === 2 && (
                            <button
                                type="button"
                                disabled={
                                    isSubmitting ||
                                    ((activeRoleTab === "STUDENT" || activeRoleTab === "TEACHER")
                                        ? stats.invalid > 0 || stats.total === 0
                                        : stats.selected === 0)
                                }
                                onClick={handleConfirm}
                                className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 transition-all shadow-sm ${isSubmitting ||
                                        ((activeRoleTab === "STUDENT" || activeRoleTab === "TEACHER")
                                            ? stats.invalid > 0 || stats.total === 0
                                            : stats.selected === 0)
                                        ? "bg-slate-300 cursor-not-allowed"
                                        : "bg-[#00236f] hover:bg-[#1e3a8a] cursor-pointer"
                                    }`}
                            >
                                <span
                                    className={`material-symbols-outlined text-[18px] ${isSubmitting ? "animate-spin" : ""
                                        }`}
                                >
                                    {isSubmitting ? "progress_activity" : "how_to_reg"}
                                </span>
                                <span>
                                    {isSubmitting
                                        ? `Đang tạo Keycloak & lưu DB...`
                                        : `Xác nhận Import ${activeRoleTab === "STUDENT" ||
                                            activeRoleTab === "TEACHER"
                                            ? stats.total
                                            : stats.selected
                                        } ${currentTabMeta.shortLabel}`}
                                </span>
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
