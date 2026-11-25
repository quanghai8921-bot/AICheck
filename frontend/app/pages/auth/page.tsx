'use client';

import React, { useState, useCallback } from "react";
import { useRouter } from 'next/navigation';
import Header from '@/components/layout/StudentHeader';
import { decodeJwtPayload } from '@/app/utils/jwt';

export default function UnifiedLoginPage() {
    const router = useRouter();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const togglePasswordVisibility = useCallback(() => {
        setShowPassword((prev) => !prev);
    }, []);

    const handleLoginSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;

        const currentEmail = email.trim();
        if (!currentEmail || !password) {
            setErrorMessage("Vui lòng nhập đầy đủ Email và Mật khẩu.");
            return;
        }

        setIsSubmitting(true);
        setErrorMessage(null);

        try {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
            const response = await fetch(`${apiUrl}/api/v1/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    email: currentEmail,
                    password: password,
                }),
            });

            const data = await response.json();

            if (response.ok && data.accessToken) {
                // 1. Giải mã JWT Token để lấy Họ và tên cùng các thông tin định danh
                const payload = decodeJwtPayload(data.accessToken);

                // Ưu tiên: Họ và tên đầy đủ (name) -> username -> email
                const fullName = payload?.name ||
                    (payload?.family_name && payload?.given_name ? `${payload.family_name} ${payload.given_name}` : null) ||
                    payload?.preferred_username ||
                    payload?.email ||
                    "Người dùng";

                const rawUsername = payload?.preferred_username || currentEmail.split('@')[0];
                const username = (rawUsername || '').trim().toUpperCase();
                const userEmail = payload?.email || currentEmail;
                const userRole = (data.role || "STUDENT").toUpperCase();

                // 2. Lưu thông tin giải mã vào sessionStorage để Header và các trang hiển thị
                sessionStorage.setItem("accessToken", data.accessToken);
                sessionStorage.setItem("tokenType", data.tokenType || "Bearer");
                sessionStorage.setItem("role", userRole);
                sessionStorage.setItem("fullName", fullName);
                sessionStorage.setItem("userEmail", userEmail);
                sessionStorage.setItem("username", username);

                // 3. Phân luồng chuyển hướng dựa trên Role nhận được từ Backend
                if (userRole === "TEACHER") {
                    sessionStorage.setItem("teacherCode", username);

                    // Tải trước profile giảng viên nếu có
                    try {
                        const profileRes = await fetch(`${apiUrl}/api/v1/teacher/profile-teacher`, {
                            headers: {
                                "Authorization": `Bearer ${data.accessToken}`,
                                "Content-Type": "application/json",
                            },
                        });
                        if (profileRes.ok) {
                            const profileData = await profileRes.json();
                            sessionStorage.setItem("teacherProfile", JSON.stringify(profileData));
                            if (profileData.teacherId) sessionStorage.setItem("teacherId", profileData.teacherId);
                            if (profileData.subjectId) sessionStorage.setItem("subjectId", profileData.subjectId);
                            if (profileData.subjectCode) sessionStorage.setItem("subjectCode", profileData.subjectCode);
                        }
                    } catch (profileErr) {
                        console.error("Không thể tải trước profile giảng viên:", profileErr);
                    }

                    router.push('/pages/teacher/dashboard/exam/createExam');
                } else if (userRole === "STUDENT") {
                    sessionStorage.setItem("studentCode", username);
                    router.push('/pages/student/exam/listExam');
                } else if (userRole === "ADMIN" || userRole === "ADMINISTRATOR") {
                    // Nếu là Admin, có thể chuyển sang cổng giảng viên hoặc dashboard quản trị
                    sessionStorage.setItem("adminUser", username);
                    router.push('/pages/teacher/dashboard/exam/createExam');
                } else {
                    router.push('/pages/home');
                }
            } else {
                setErrorMessage(data.message || "Email hoặc mật khẩu không chính xác. Vui lòng thử lại!");
            }
        } catch (error) {
            console.error("Lỗi kết nối máy chủ:", error);
            setErrorMessage("Không thể kết nối đến máy chủ xác thực. Vui lòng kiểm tra lại đường truyền!");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased flex flex-col">
            {/* Header */}
            <Header
                isLoggedIn={false}
                onlyTitle={true}
                onLogout={() => {
                    if (typeof window !== 'undefined') {
                        sessionStorage.clear();
                    }
                    router.push('/pages/home');
                }}
            />

            {/* Main Form Body */}
            <main className="w-full pt-20 pb-12 flex-1 flex flex-col justify-center items-center px-4 md:px-6">
                <div className="w-full max-w-lg mx-auto my-auto">
                    <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 flex flex-col gap-6">
                        {/* Title Header */}
                        <div className="flex flex-col gap-1.5 text-center">
                            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#eff4ff] text-[#00236f] mx-auto mb-2 border border-[#dce1ff]">
                                <span className="material-symbols-outlined text-[28px]">lock_person</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#00236f] tracking-tight">
                                Đăng Nhập Hệ Thống
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500">
                                Cổng đăng nhập của hệ thống
                            </p>
                        </div>

                        {/* Error Alert */}
                        {errorMessage && (
                            <div className="p-3.5 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2.5 animate-in fade-in">
                                <span className="material-symbols-outlined text-[20px] shrink-0 text-red-600">
                                    error
                                </span>
                                <span>{errorMessage}</span>
                            </div>
                        )}

                        {/* Form */}
                        <form className="flex flex-col gap-4" onSubmit={handleLoginSubmit}>
                            {/* Email Field */}
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-semibold text-slate-800" htmlFor="email">
                                    Địa chỉ Email tài khoản <span className="text-red-500">*</span>
                                </label>
                                <div className="relative flex items-center">
                                    <span className="material-symbols-outlined absolute left-3.5 text-slate-400 text-[20px] pointer-events-none">
                                        mail
                                    </span>
                                    <input
                                        className="w-full pl-11 pr-4 py-3 bg-slate-50 text-slate-900 border border-slate-200 rounded-xl focus:bg-white focus:border-[#00236f] focus:ring-2 focus:ring-[#dce9ff] transition-all outline-none text-sm font-medium"
                                        id="email"
                                        placeholder="user@university.edu.vn"
                                        required
                                        type="email"
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* Password Field */}
                            <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between text-xs font-semibold">
                                    <label className="text-slate-800" htmlFor="password">
                                        Mật khẩu <span className="text-red-500">*</span>
                                    </label>
                                    <button
                                        type="button"
                                        className="text-[#00236f] hover:underline"
                                        onClick={() => router.push('/pages/student/auth/forgot-password')}
                                    >
                                        Quên mật khẩu ?
                                    </button>
                                </div>
                                <div className="relative flex items-center">
                                    <span className="material-symbols-outlined absolute left-3.5 text-slate-400 text-[20px] pointer-events-none">
                                        lock
                                    </span>
                                    <input
                                        className="w-full pl-11 pr-12 py-3 bg-slate-50 text-slate-900 border border-slate-200 rounded-xl focus:bg-white focus:border-[#00236f] focus:ring-2 focus:ring-[#dce9ff] transition-all outline-none text-sm font-medium"
                                        id="password"
                                        placeholder="Nhập mật khẩu của bạn"
                                        required
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        className="absolute right-3.5 text-slate-400 hover:text-slate-700 transition-colors focus:outline-none cursor-pointer"
                                        onClick={togglePasswordVisibility}
                                        title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                                    >
                                        <span className="material-symbols-outlined text-[20px]">
                                            {showPassword ? "visibility" : "visibility_off"}
                                        </span>
                                    </button>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <button
                                className={`w-full mt-2 py-3.5 px-6 rounded-xl font-bold text-sm text-white flex items-center justify-center gap-2 shadow-md transition-all ${isSubmitting
                                        ? "bg-[#00236f]/70 cursor-not-allowed opacity-90"
                                        : "bg-[#00236f] hover:bg-[#1e3a8a] active:scale-[0.99] cursor-pointer shadow-[#00236f]/20"
                                    }`}
                                disabled={isSubmitting}
                                type="submit"
                            >
                                {isSubmitting ? (
                                    <>
                                        <span className="material-symbols-outlined text-[20px] animate-spin">
                                            progress_activity
                                        </span>
                                        <span>Đang xác thực thông tin...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>ĐĂNG NHẬP HỆ THỐNG</span>
                                        <span className="material-symbols-outlined text-[20px]">
                                            arrow_forward
                                        </span>
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="w-full bg-white border-t border-slate-200 py-4 text-center text-xs text-slate-500">
                <p>© 2026 AICheck System • Hệ Thống Khảo Thí &amp; Đánh Giá Năng Lực Trực Tuyến</p>
            </footer>
        </div>
    );
}
