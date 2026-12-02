"use client";

import { useRouter, usePathname } from "next/navigation";

export default function AdminSidebar() {
    const router = useRouter();
    const pathname = usePathname();

    const isActive = (path: string) =>
        pathname === path || pathname?.startsWith(path + "/");

    const getItemClass = (path: string) =>
        isActive(path)
            ? "flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#dce9ff] text-[#00236f] font-bold text-sm shadow-xs transition-all w-full text-left cursor-pointer"
            : "flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-[#444651] hover:bg-[#dce9ff]/50 hover:text-[#0b1c30] text-sm transition-all w-full text-left cursor-pointer";

    return (
        <aside className="fixed left-0 top-16 bottom-0 w-72 bg-white shadow-[0_1px_8px_rgba(0,0,0,0.03)] border-r border-slate-100 z-40 flex flex-col justify-between overflow-y-auto">
            <div className="p-4">
                <div className="px-2 pb-2 mb-2 text-xs text-[#515f74] uppercase font-bold tracking-wider">
                    Quản trị người dùng
                </div>
                <nav className="flex flex-col gap-1">
                    <button
                        className={getItemClass("/pages/admin/dashboard/users")}
                        type="button"
                        onClick={() => router.push("/pages/admin/dashboard/users")}
                    >
                        <span
                            className={`material-symbols-outlined text-[20px] ${
                                isActive("/pages/admin/dashboard/users") ? "text-[#00236f]" : ""
                            }`}
                        >
                            group
                        </span>
                        <span>Quản lý người dùng</span>
                    </button>

                    <button
                        className={getItemClass("/pages/admin/dashboard/classes")}
                        type="button"
                        onClick={() => router.push("/pages/admin/dashboard/classes")}
                    >
                        <span
                            className={`material-symbols-outlined text-[20px] ${
                                isActive("/pages/admin/dashboard/classes") ? "text-[#00236f]" : ""
                            }`}
                        >
                            class
                        </span>
                        <span>Phân lớp sinh viên</span>
                    </button>

                    <button
                        className={getItemClass("/pages/admin/dashboard/teacher-classes")}
                        type="button"
                        onClick={() => router.push("/pages/admin/dashboard/teacher-classes")}
                    >
                        <span
                            className={`material-symbols-outlined text-[20px] ${
                                isActive("/pages/admin/dashboard/teacher-classes")
                                    ? "text-[#00236f]"
                                    : ""
                            }`}
                        >
                            co_present
                        </span>
                        <span>Phân lớp giảng viên</span>
                    </button>
                </nav>

                <div className="mt-6 px-2 pb-2 mb-2 text-xs text-[#515f74] uppercase font-bold tracking-wider">
                    Danh mục đào tạo
                </div>
                <nav className="flex flex-col gap-1">
                    <button
                        className={getItemClass("/pages/admin/dashboard/major-subjects")}
                        type="button"
                        onClick={() => router.push("/pages/admin/dashboard/major-subjects")}
                    >
                        <span
                            className={`material-symbols-outlined text-[20px] ${
                                isActive("/pages/admin/dashboard/major-subjects")
                                    ? "text-[#00236f]"
                                    : ""
                            }`}
                        >
                            account_tree
                        </span>
                        <span>Ngành &amp; Môn học</span>
                    </button>

                    <button
                        className={getItemClass("/pages/admin/dashboard/questions")}
                        type="button"
                        onClick={() => router.push("/pages/admin/dashboard/questions")}
                    >
                        <span
                            className={`material-symbols-outlined text-[20px] ${
                                isActive("/pages/admin/dashboard/questions") ? "text-[#00236f]" : ""
                            }`}
                        >
                            quiz
                        </span>
                        <span>Quản lý câu hỏi</span>
                    </button>
                </nav>
            </div>
        </aside>
    );
}
