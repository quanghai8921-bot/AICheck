"use client";

import React from "react";
import { ManagedUser, RoleName, UserStatus } from "./types";

interface UserDetailModalProps {
    user: ManagedUser | null;
    isUpdatingStatus?: boolean;
    onClose: () => void;
    onChangeRole: (userId: string, roleName: RoleName) => void;
    onChangeStatus: (userId: string, status: UserStatus) => void;
}

export default function UserDetailModal({
    user,
    isUpdatingStatus = false,
    onClose,
    onChangeRole,
    onChangeStatus,
}: UserDetailModalProps) {
    if (!user) return null;

    return (
        <div className="fixed inset-0 z-[100] bg-[#0b1c30]/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-[#f8f9ff] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#00236f] text-white font-bold text-sm flex items-center justify-center">
                            {user.fullName
                                .trim()
                                .split(/\s+/)
                                .slice(-2)
                                .map((w) => w[0])
                                .join("")
                                .toUpperCase()}
                        </div>
                        <div>
                            <h3 className="text-base font-extrabold text-[#00236f]">
                                {user.fullName}
                            </h3>
                            <p className="text-xs text-[#515f74]">{user.email}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                        <span className="material-symbols-outlined text-[20px]">close</span>
                    </button>
                </div>

                <div className="p-6 flex flex-col gap-5 max-h-[75vh] overflow-y-auto text-xs">
                    {/* Role & Status Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#eff4ff]/60 border border-[#dce1ff]">
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-[#515f74] uppercase">
                                Vai trò (Role)
                            </label>
                            <select
                                value={user.roleName}
                                onChange={(e) =>
                                    onChangeRole(user.userId, e.target.value as RoleName)
                                }
                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-[#00236f] outline-none focus:border-[#00236f] cursor-pointer"
                            >
                                <option value="STUDENT">STUDENT - Sinh viên</option>
                                <option value="TEACHER">TEACHER - Giảng viên</option>
                                <option value="ADMIN">ADMIN - Quản trị viên</option>
                            </select>
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[11px] font-bold text-[#515f74] uppercase">
                                Trạng thái tài khoản
                            </label>
                            <select
                                value={user.status}
                                disabled={isUpdatingStatus}
                                onChange={(e) =>
                                    onChangeStatus(user.userId, e.target.value as UserStatus)
                                }
                                className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-bold text-[#0b1c30] outline-none focus:border-[#00236f] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                <option value="ACTIVE">ACTIVE - Đang hoạt động</option>
                                <option value="INACTIVE">INACTIVE - Tạm ngưng</option>
                                <option value="LOCKED">LOCKED - Đã khóa</option>
                            </select>
                        </div>
                    </div>

                    {/* User Entity Fields */}
                    <div>
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-[#515f74] mb-2.5">
                            Thông tin cơ bản (Entity User)
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <InfoItem label="Số điện thoại (phoneNumber)" value={user.phoneNumber} />
                            <InfoItem label="CCCD / CMND (identificationCard)" value={user.identificationCard} />
                            <InfoItem label="Ngày sinh (dateOfBirth)" value={user.dateOfBirth} />
                            <InfoItem label="Giới tính (sex)" value={user.sex} />
                            <InfoItem label="Ngày tạo (createdAt)" value={user.createdAt} />
                            <InfoItem label="Địa chỉ (address)" value={user.address} fullWidth />
                        </div>
                    </div>

                    {/* Student Entity Fields */}
                    {user.roleName === "STUDENT" && (
                        <div>
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-sky-700 mb-2.5">
                                Hồ sơ Sinh viên (Entity Student)
                            </h4>
                            {user.student ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <InfoItem label="Mã sinh viên (studentCode)" value={user.student.studentCode} />
                                    <InfoItem
                                        label="Mã lớp (classSchool)"
                                        value={user.student.classCode || "Chưa xếp lớp"}
                                    />
                                    <InfoItem
                                        label="Chuyên ngành (Major)"
                                        value={
                                            user.student.majorName
                                                ? `${user.student.majorName}${user.student.majorCode
                                                    ? ` (${user.student.majorCode})`
                                                    : ""
                                                }`
                                                : user.student.majorCode || "---"
                                        }
                                        fullWidth
                                    />
                                    <InfoItem label="Học kỳ (semester)" value={`Kỳ ${user.student.semester}`} />
                                    <InfoItem
                                        label="Niên khóa (startYear - endYear)"
                                        value={`${user.student.startYear} - ${user.student.endYear}`}
                                    />
                                </div>
                            ) : (
                                <p className="text-slate-500 italic">
                                    Chưa có dữ liệu chi tiết trong bảng Student (vừa chuyển đổi Role).
                                </p>
                            )}
                        </div>
                    )}

                    {/* Teacher Entity Fields */}
                    {user.roleName === "TEACHER" && (
                        <div>
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 mb-2.5">
                                Hồ sơ Giảng viên (Entity Teacher)
                            </h4>
                            {user.teacher ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <InfoItem label="Mã giảng viên (teacherCode)" value={user.teacher.teacherCode} />
                                    <InfoItem
                                        label="Kinh nghiệm (experience)"
                                        value={`${user.teacher.experience} tháng`}
                                    />
                                    <InfoItem
                                        label="Môn phụ trách (Subject)"
                                        value={
                                            user.teacher.subjectName
                                                ? `${user.teacher.subjectName}${user.teacher.subjectCode
                                                    ? ` (${user.teacher.subjectCode})`
                                                    : ""
                                                }`
                                                : user.teacher.subjectCode || "---"
                                        }
                                        fullWidth
                                    />
                                    <InfoItem
                                        label="Năm tham gia (startYear)"
                                        value={String(user.teacher.startYear)}
                                    />
                                    <InfoItem
                                        label="Năm kết thúc (endYear)"
                                        value={
                                            user.teacher.endYear !== null &&
                                            user.teacher.endYear !== undefined
                                                ? String(user.teacher.endYear)
                                                : "Chưa có"
                                        }
                                    />
                                    <InfoItem
                                        label="Các lớp phụ trách (classSchools)"
                                        value={
                                            user.teacher.classCodes && user.teacher.classCodes.length > 0
                                                ? user.teacher.classCodes.join(", ")
                                                : "Chưa phân lớp"
                                        }
                                        fullWidth
                                    />
                                </div>
                            ) : (
                                <p className="text-slate-500 italic">
                                    Chưa có dữ liệu chi tiết trong bảng Teacher (vừa chuyển đổi Role).
                                </p>
                            )}
                        </div>
                    )}
                </div>

                <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-xs font-bold cursor-pointer"
                    >
                        Đóng
                    </button>
                </div>
            </div>
        </div>
    );
}

function InfoItem({
    label,
    value,
    fullWidth = false,
}: {
    label: string;
    value: string;
    fullWidth?: boolean;
}) {
    return (
        <div
            className={`p-3 rounded-xl bg-slate-50 border border-slate-100 ${fullWidth ? "sm:col-span-2" : ""
                }`}
        >
            <div className="text-[11px] text-[#515f74] font-medium">{label}</div>
            <div className="text-xs font-bold text-[#0b1c30] mt-0.5">{value || "---"}</div>
        </div>
    );
}
