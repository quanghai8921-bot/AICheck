"use client";
import React, { useState, useRef, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { getTeacherProfile, TeacherProfileResponse } from '@/app/services/teacherService';

interface TeacherProfileState {
    teacherId?: string;
    name: string;
    teacherCode: string;
    email: string;
    subjectId?: string;
    subjectCode?: string;
    subjectName?: string;
    department: string;
    shortName: string;
}

// Helper giải mã JWT Token có hỗ trợ Unicode UTF-8 (Tiếng Việt)
const decodeJwtPayload = (token: string) => {
    try {
        const base64Url = token.split('.')[1];
        if (!base64Url) return null;
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const binaryStr = atob(base64);
        const bytes = Uint8Array.from(binaryStr, (c) => c.charCodeAt(0));
        return JSON.parse(new TextDecoder('utf-8').decode(bytes));
    } catch (e) {
        console.error('Lỗi giải mã token UTF-8:', e);
        return null;
    }
};

// Helper trích xuất chữ cái đầu viết tắt cho avatar
const getInitials = (fullName: string) => {
    if (!fullName) return 'GV';
    const words = fullName.trim().split(/\s+/);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

export default function TeacherHeader() {
    const router = useRouter();
    const pathname = usePathname();
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const [teacher, setTeacher] = useState<TeacherProfileState>({
        name: 'Giảng viên',
        teacherCode: '',
        email: '',
        department: 'Hội đồng Chấm thi',
        shortName: 'GV',
    });
    const [currentTime, setCurrentTime] = useState<string>('');
    const [mounted, setMounted] = useState<boolean>(false);

    // Đồng hồ thời gian thực
    useEffect(() => {
        setMounted(true);
        const updateTime = () => {
            const now = new Date();
            setCurrentTime(now.toLocaleTimeString('vi-VN', { hour12: false }));
        };
        updateTime();
        const timer = setInterval(updateTime, 1000);
        return () => clearInterval(timer);
    }, []);

    // Đọc và tích hợp API /api/v1/teacher/profile-teacher
    // LƯU Ý: TeacherHeader nằm trong layout /pages/teacher nên đã được mount từ trang đăng nhập
    // (lúc chưa có token). Khi router.push sang dashboard, layout KHÔNG remount, vì vậy phải
    // chạy lại effect mỗi khi pathname thay đổi để đọc token/profile mới sau khi đăng nhập.
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const token = sessionStorage.getItem('accessToken');

        if (!token) {
            setTeacher({
                name: 'Giảng viên',
                teacherCode: '',
                email: '',
                department: 'Hội đồng Chấm thi',
                shortName: 'GV',
            });
            return;
        }
        const savedTeacherCode = (sessionStorage.getItem('teacherCode') || '').toUpperCase();
        const savedFullName = sessionStorage.getItem('fullName') || '';
        const savedProfileStr = sessionStorage.getItem('teacherProfile');

        // 1. Khởi tạo nhanh từ sessionStorage nếu đã có để giao diện mượt mà
        if (savedProfileStr) {
            try {
                const cached: TeacherProfileResponse = JSON.parse(savedProfileStr);
                const code = (cached.teacherCode || savedTeacherCode).toUpperCase();
                const name = cached.fullName || savedFullName || (code ? `Giảng viên ${code}` : 'Giảng viên');
                setTeacher({
                    teacherId: cached.teacherId,
                    name,
                    teacherCode: code,
                    email: cached.email || '',
                    subjectId: cached.subjectId,
                    subjectCode: cached.subjectCode,
                    subjectName: cached.subjectName,
                    department: cached.subjectCode ? `Bộ môn ${cached.subjectCode}` : 'Hội đồng Chấm thi',
                    shortName: getInitials(name),
                });
            } catch (err) {
                console.error('Lỗi khi đọc teacherProfile từ sessionStorage:', err);
            }
        } else if (token) {
            const payload = decodeJwtPayload(token);
            if (payload) {
                const code = (savedTeacherCode || payload.preferred_username || '').toUpperCase();
                const name = savedFullName || payload.name || (code ? `Giảng viên ${code}` : 'Giảng viên');
                const email = payload.email || (code ? `${code.toLowerCase()}@school.edu.vn` : '');
                const department = payload.department || 'Hội đồng Chấm thi';
                setTeacher({
                    name,
                    teacherCode: code,
                    email,
                    department,
                    shortName: getInitials(name),
                });
            }
        } else if (savedTeacherCode || savedFullName) {
            const name = savedFullName || `Giảng viên ${savedTeacherCode.toUpperCase()}`;
            setTeacher({
                name,
                teacherCode: savedTeacherCode.toUpperCase(),
                email: savedTeacherCode ? `${savedTeacherCode.toLowerCase()}@school.edu.vn` : '',
                department: 'Hội đồng Chấm thi',
                shortName: getInitials(name),
            });
        }

        // 2. Gọi API /api/v1/teacher/profile-teacher nếu chưa có profile hoặc thiếu subjectName trong cache
        let isCacheOutdated = false;
        if (savedProfileStr) {
            try {
                const parsed = JSON.parse(savedProfileStr);
                if (!parsed.subjectName) {
                    isCacheOutdated = true;
                }
            } catch {
                isCacheOutdated = true;
            }
        }
        if (token && (!savedProfileStr || isCacheOutdated)) {
            getTeacherProfile()
                .then((profile) => {
                    if (profile) {
                        const name = profile.fullName || (profile.teacherCode ? `Giảng viên ${profile.teacherCode}` : 'Giảng viên');
                        setTeacher({
                            teacherId: profile.teacherId,
                            name,
                            teacherCode: profile.teacherCode,
                            email: profile.email,
                            subjectId: profile.subjectId,
                            subjectCode: profile.subjectCode,
                            subjectName: profile.subjectName,
                            department: profile.subjectCode ? `Bộ môn ${profile.subjectCode}` : 'Hội đồng Chấm thi',
                            shortName: getInitials(name),
                        });

                        // Lưu vào sessionStorage để các trang khác có thể sử dụng (như tạo đề, xem ngân hàng câu hỏi)
                        sessionStorage.setItem('teacherProfile', JSON.stringify(profile));
                        if (profile.teacherId) sessionStorage.setItem('teacherId', profile.teacherId);
                        if (profile.subjectId) sessionStorage.setItem('subjectId', profile.subjectId);
                        if (profile.subjectCode) sessionStorage.setItem('subjectCode', profile.subjectCode);
                        if (profile.teacherCode) sessionStorage.setItem('teacherCode', profile.teacherCode);
                        window.dispatchEvent(new Event('teacher-profile-updated'));
                    }
                })
                .catch((error) => {
                    console.error('Lỗi tải thông tin giáo viên từ API /api/v1/teacher/profile-teacher:', error);
                });
        }
    }, [pathname]);

    // Đóng dropdown khi click ra ngoài
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsDropdownOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    const handleLogout = () => {
        setIsDropdownOpen(false);
        if (typeof window !== 'undefined') {
            sessionStorage.clear();
        }
        router.push('/pages/auth');
    };

    return (
        <header className="fixed top-0 left-0 right-0 h-16 bg-white/95 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.04)] z-50">
            <div className="h-16 w-full px-6 flex items-center justify-between gap-4">
                {/* Branding / Logo */}
                <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-[#1e3a8a] text-white shadow-sm">
                        <span className="material-symbols-outlined text-[24px]">school</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="font-['Plus_Jakarta_Sans'] text-lg font-bold text-[#00236f] tracking-tight leading-tight uppercase">
                            HỆ THỐNG KHẢO THÍ HỌC THUẬT TRỰC TUYẾN
                        </span>
                        <span className="text-xs font-semibold text-[#515f74] tracking-normal uppercase">
                            CỔNG THÔNG TIN GIẢNG VIÊN &amp; HỘI ĐỒNG CHẤM THI
                        </span>
                    </div>
                </div>

                {/* Right Info & Tools */}
                <div className="flex items-center gap-6">
                    {/* Live Clock */}
                    <div className="hidden lg:flex items-center gap-1 px-3 py-1 rounded-full bg-[#eff4ff] text-[#515f74] text-xs font-semibold">
                        <span className="material-symbols-outlined text-[16px]">schedule</span>
                        <span suppressHydrationWarning>{mounted ? currentTime : '--:--:--'}</span>
                    </div>

                    {/* Notifications */}
                    <button
                        className="relative p-1 text-[#444651] hover:text-[#0b1c30] hover:bg-[#eff4ff] rounded-xl transition-colors"
                        type="button"
                        title="Thông báo"
                    >
                        <span className="material-symbols-outlined text-[22px]">notifications</span>
                        <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#ba1a1a] text-white text-[10px] font-bold">
                            3
                        </span>
                    </button>

                    {/* Teacher Profile Info with Dropdown */}
                    <div className="relative" ref={dropdownRef}>
                        <button
                            type="button"
                            onClick={() => setIsDropdownOpen((prev) => !prev)}
                            className={`flex items-center gap-2 pl-2 pr-2 py-1 border-l border-[#c5c5d3] transition-all text-left focus:outline-none cursor-pointer rounded-xl ${pathname?.startsWith('/pages/teacher/dashboard/profile')
                                    ? 'bg-[#eff4ff] text-[#00236f] font-semibold'
                                    : 'hover:opacity-90'
                                }`}
                        >
                            <div className="w-8 h-8 rounded-full bg-[#00236f] flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow-xs">
                                {teacher.shortName}
                            </div>
                            <div className="hidden md:flex flex-col text-left">
                                <span className="text-sm font-semibold text-[#0b1c30] leading-tight">
                                    {teacher.name}
                                </span>
                                <span className="text-xs text-[#515f74] leading-tight">
                                    {teacher.teacherCode
                                        ? `${teacher.teacherCode}${teacher.subjectCode ? ` • Môn: ${teacher.subjectCode}` : ` • ${teacher.department}`}`
                                        : teacher.department}
                                </span>
                            </div>
                            <span className={`material-symbols-outlined text-[#515f74] text-[20px] transition-transform duration-200 ${isDropdownOpen ? 'rotate-180 text-[#00236f]' : ''}`}>
                                arrow_drop_down
                            </span>
                        </button>

                        {/* Dropdown Menu */}
                        {isDropdownOpen && (
                            <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                                <div className="px-4 py-3 border-b border-slate-100 flex flex-col gap-1">
                                    <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Tài khoản Giảng viên</span>
                                    <span className="text-sm font-bold text-[#00236f] truncate">{teacher.name}</span>
                                    {teacher.email && (
                                        <div className="flex items-center gap-1.5 text-xs text-[#515f74]">
                                            <span className="material-symbols-outlined text-[15px] text-slate-400">mail</span>
                                            <span className="truncate">{teacher.email}</span>
                                        </div>
                                    )}
                                    {teacher.teacherCode && (
                                        <div className="flex items-center gap-1.5 text-xs text-[#00236f] font-semibold">
                                            <span className="material-symbols-outlined text-[15px] text-[#00236f]">badge</span>
                                            <span>Mã GV: {teacher.teacherCode}</span>
                                        </div>
                                    )}
                                    {teacher.subjectCode && (
                                        <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                                            <span className="material-symbols-outlined text-[15px] text-emerald-600">menu_book</span>
                                            <span>Môn phụ trách: <span className="font-bold">{teacher.subjectCode}{teacher.subjectName ? ` - ${teacher.subjectName}` : ''}</span></span>
                                        </div>
                                    )}
                                </div>

                                <div className="border-t border-slate-100 pt-1">
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="w-full px-4 py-2 text-left text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-[18px] text-red-600">logout</span>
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
