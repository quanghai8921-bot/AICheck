"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { decodeJwtPayload, getJwtFullName } from "@/app/utils/jwt";

interface AdminProfileState {
    name: string;
    username: string;
    email: string;
    role: string;
    shortName: string;
}

const getInitials = (fullName: string) => {
    if (!fullName) return "AD";
    const words = fullName.trim().split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

export default function AdminHeader() {
    const router = useRouter();
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const [admin, setAdmin] = useState<AdminProfileState>({
        name: "Quản trị viên",
        username: "ADMIN",
        email: "admin@aicheck.edu.vn",
        role: "ADMIN",
        shortName: "AD",
    });
    const [currentTime, setCurrentTime] = useState<string>("");
    const [mounted, setMounted] = useState<boolean>(false);

    useEffect(() => {
        setMounted(true);
        const updateTime = () => {
            setCurrentTime(new Date().toLocaleTimeString("vi-VN", { hour12: false }));
        };
        updateTime();
        const timer = setInterval(updateTime, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const token = sessionStorage.getItem("accessToken");
        const savedFullName = sessionStorage.getItem("fullName") || "";
        const savedEmail = sessionStorage.getItem("userEmail") || "";
        const savedUsername = (sessionStorage.getItem("username") || sessionStorage.getItem("adminUser") || "").toUpperCase();

        if (token) {
            const payload = decodeJwtPayload(token);
            const name = savedFullName || getJwtFullName(payload) || "Quản trị viên";
            const email = savedEmail || payload?.email || "admin@aicheck.edu.vn";
            const username = savedUsername || (payload?.preferred_username || "ADMIN").toUpperCase();
            setAdmin({
                name,
                username,
                email,
                role: (sessionStorage.getItem("role") || "ADMIN").toUpperCase(),
                shortName: getInitials(name),
            });
        } else if (savedFullName || savedUsername) {
            const name = savedFullName || "Quản trị viên";
            setAdmin({
                name,
                username: savedUsername || "ADMIN",
                email: savedEmail || "admin@aicheck.edu.vn",
                role: "ADMIN",
                shortName: getInitials(name),
            });
        }
    }, []);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleLogout = () => {
        setIsDropdownOpen(false);
        if (typeof window !== "undefined") {
            sessionStorage.clear();
        }
        router.push("/pages/auth");
    };

    return (
        <header className="fixed top-0 left-0 right-0 h-16 bg-white/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-50 border-b border-slate-100">
            <div className="h-16 w-full px-6 flex items-center justify-between gap-4">
                {/* Branding / Logo */}
                <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#00236f] text-white shadow-sm">
                        <span className="material-symbols-outlined text-[24px]">admin_panel_settings</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#00236f] tracking-tight leading-tight uppercase">
                            HỆ THỐNG KHẢO THÍ HỌC THUẬT TRỰC TUYẾN
                        </span>
                        <span className="text-xs font-semibold text-[#515f74] tracking-normal uppercase">
                            CỔNG QUẢN TRỊ HỆ THỐNG &amp; PHÂN QUYỀN (ADMIN)
                        </span>
                    </div>
                </div>

                {/* Right Info & Tools */}
                <div className="flex items-center gap-5">
                    {/* Live Clock */}
                    <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eff4ff] text-[#515f74] text-xs font-semibold">
                        <span className="material-symbols-outlined text-[16px]">schedule</span>
                        <span suppressHydrationWarning>{mounted ? currentTime : "--:--:--"}</span>
                    </div>

                    {/* Admin Profile Dropdown */}
                    <div className="relative" ref={dropdownRef}>
                        <button
                            type="button"
                            onClick={() => setIsDropdownOpen((prev) => !prev)}
                            className="flex items-center gap-2 pl-3 pr-2 py-1 border-l border-[#c5c5d3] hover:opacity-90 transition-all text-left focus:outline-none cursor-pointer rounded-xl"
                        >
                            <div className="w-8 h-8 rounded-full bg-[#00236f] flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow-xs">
                                {admin.shortName}
                            </div>
                            <div className="hidden md:flex flex-col text-left">
                                <span className="text-sm font-semibold text-[#0b1c30] leading-tight">
                                    {admin.name}
                                </span>
                                <span className="text-xs text-[#515f74] leading-tight">
                                    Quản trị viên
                                </span>
                            </div>
                            <span
                                className={`material-symbols-outlined text-[#515f74] text-[20px] transition-transform duration-200 ${
                                    isDropdownOpen ? "rotate-180 text-[#00236f]" : ""
                                }`}
                            >
                                arrow_drop_down
                            </span>
                        </button>

                        {isDropdownOpen && (
                            <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white shadow-xl border border-slate-200 py-2 z-50">
                                <div className="px-4 py-3 border-b border-slate-100 flex flex-col gap-1">
                                    <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                                        Tài khoản Quản trị viên
                                    </span>
                                    <span className="text-sm font-bold text-[#00236f] truncate">
                                        {admin.name}
                                    </span>
                                    <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
                                        <span className="material-symbols-outlined text-[15px] text-emerald-600">
                                            verified_user
                                        </span>
                                        <span>Vai trò: {admin.role}</span>
                                    </div>
                                </div>
                                <div className="pt-1">
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="w-full px-4 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-[18px] text-red-600">
                                            logout
                                        </span>
                                        <span>Đăng xuất</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Logout Button */}
                    <button
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#eff4ff] hover:bg-[#ffdad6] text-[#444651] hover:text-[#ba1a1a] transition-all text-xs font-semibold cursor-pointer"
                        title="Đăng xuất"
                        type="button"
                        onClick={handleLogout}
                    >
                        <span className="material-symbols-outlined text-[18px]">logout</span>
                        <span className="hidden sm:inline">Thoát</span>
                    </button>
                </div>
            </div>
        </header>
    );
}
