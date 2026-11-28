"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { decodeJwtPayload, getJwtFullName } from "@/app/utils/jwt";
import {
    BankQuestionResponse,
    CreateExamResponse,
    ExamType,
    TeacherClassResponse,
    TeacherProfileResponse,
    createExam,
    getBankQuestions,
    getTeacherClasses,
    getTeacherProfile,
} from "@/app/services/teacherService";

const EXAM_TYPE_OPTIONS: { value: ExamType; label: string }[] = [
    { value: "EXAM", label: "Bài thi" },
    { value: "QUIZ", label: "Kiểm tra nhanh" },
    { value: "HOMEWORK", label: "Bài tập về nhà" },
];

const STATUS_LABEL: Record<string, string> = {
    PREPARE: "Chờ mở",
    OPEN: "Đang mở",
    CLOSED: "Đã kết thúc",
};

const pad = (n: number) => String(n).padStart(2, "0");

// Định dạng ngày theo YYYY-MM-DD
const formatDateStr = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Định dạng giờ theo HH:mm
const formatTimeStr = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// Hàm sinh ngày và giờ mặc định hợp lệ (từ hiện tại trở đi)
const getDefaultSchedule = () => {
    const now = new Date();
    // Làm tròn lên mốc 15 phút kế tiếp và cộng thêm 15 phút an toàn
    const start = new Date(now.getTime() + 15 * 60 * 1000);
    const remainder = start.getMinutes() % 15;
    if (remainder !== 0) {
        start.setMinutes(start.getMinutes() + (15 - remainder));
    }
    start.setSeconds(0, 0);

    // Mặc định ca thi kéo dài 90 phút
    const end = new Date(start.getTime() + 90 * 60 * 1000);

    return {
        startDate: formatDateStr(start),
        startTime: formatTimeStr(start),
        endDate: formatDateStr(end),
        endTime: formatTimeStr(end),
    };
};

// Ghép ngày + giờ thành LocalDateTime (YYYY-MM-DDTHH:mm:00) cho backend
const toLocalDateTime = (date: string, time: string) => `${date}T${time}:00`;

const formatDateTimeDisplay = (value: string) => {
    const d = new Date(value);
    if (isNaN(d.getTime())) return value;
    return d.toLocaleString("vi-VN", { hour12: false });
};

const inputClass =
    "w-full h-11 px-3 py-2 bg-white rounded-xl text-sm text-[#0b1c30] focus:outline-none focus:ring-2 focus:ring-[#00236f] border border-slate-200";

export default function CreateExamPage() {
    // Hồ sơ giảng viên
    const [profile, setProfile] = useState<TeacherProfileResponse | null>(null);

    // Form: Bước 1
    const [title, setTitle] = useState("");
    const [examType, setExamType] = useState<ExamType>("EXAM");
    const [assignedClasses, setAssignedClasses] = useState<TeacherClassResponse[]>([]);
    const [selectedClassId, setSelectedClassId] = useState<string>("");
    const [isLoadingClasses, setIsLoadingClasses] = useState(true);
    const [classesError, setClassesError] = useState<string | null>(null);

    // Form: Bước 2 (Cấu hình thời gian bắt đầu và kết thúc riêng biệt)
    const [initialSchedule] = useState(getDefaultSchedule);
    const [startDate, setStartDate] = useState(initialSchedule.startDate);
    const [startTime, setStartTime] = useState(initialSchedule.startTime);
    const [endDate, setEndDate] = useState(initialSchedule.endDate);
    const [endTime, setEndTime] = useState(initialSchedule.endTime);

    // Form: Bước 3 (Ngân hàng câu hỏi)
    const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
    const [questions, setQuestions] = useState<BankQuestionResponse[]>([]);
    const [isLoadingQuestions, setIsLoadingQuestions] = useState(true);
    const [questionsError, setQuestionsError] = useState<string | null>(null);
    const [searchBankQuery, setSearchBankQuery] = useState("");

    // Trạng thái gửi form
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [createdExam, setCreatedExam] = useState<CreateExamResponse | null>(null);
    const [fallbackTeacherName, setFallbackTeacherName] = useState<string>("");

    useEffect(() => {
        const savedName = sessionStorage.getItem("fullName");
        if (savedName && !savedName.includes("@")) {
            setFallbackTeacherName(savedName);
            return;
        }
        const token = sessionStorage.getItem("accessToken");
        if (token) {
            const jwtName = getJwtFullName(decodeJwtPayload(token));
            if (jwtName) setFallbackTeacherName(jwtName);
        }
    }, []);

    // Ngày tối thiểu được phép chọn cho ngày bắt đầu (hôm nay)
    const minStartDate = useMemo(() => formatDateStr(new Date()), []);

    // Xử lý thay đổi ngày bắt đầu -> tự động đồng bộ ngày kết thúc nếu cần
    const handleStartDateChange = (val: string) => {
        setStartDate(val);
        if (endDate < val) {
            setEndDate(val);
        }
    };

    // ---- Tải hồ sơ giảng viên ----
    useEffect(() => {
        const loadFromCache = () => {
            const raw = sessionStorage.getItem("teacherProfile");
            if (!raw) return false;
            try {
                const parsed = JSON.parse(raw);
                if (!parsed.subjectName) return false;
                setProfile(parsed);
                return true;
            } catch {
                return false;
            }
        };

        if (!loadFromCache()) {
            getTeacherProfile()
                .then((p) => {
                    setProfile(p);
                    sessionStorage.setItem("teacherProfile", JSON.stringify(p));
                })
                .catch((err) => console.warn("Không thể tải hồ sơ giảng viên:", err instanceof Error ? err.message : err));
        }

        window.addEventListener("teacher-profile-updated", loadFromCache);
        return () => window.removeEventListener("teacher-profile-updated", loadFromCache);
    }, []);

    // ---- Tải ngân hàng câu hỏi ----
    const loadQuestions = useCallback(async () => {
        setIsLoadingQuestions(true);
        setQuestionsError(null);
        try {
            const data = await getBankQuestions();
            setQuestions(data ?? []);
        } catch (err) {
            setQuestionsError(err instanceof Error ? err.message : "Không thể tải ngân hàng câu hỏi");
        } finally {
            setIsLoadingQuestions(false);
        }
    }, []);

    useEffect(() => {
        loadQuestions();
    }, [loadQuestions]);

    // ---- Tải danh sách lớp học giảng viên phụ trách ----
    const loadAssignedClasses = useCallback(async () => {
        setIsLoadingClasses(true);
        setClassesError(null);
        try {
            const data = await getTeacherClasses();
            const list = data ?? [];
            setAssignedClasses(list);
            setSelectedClassId((prev) =>
                prev && list.some((c) => c.classId === prev)
                    ? prev
                    : list.length > 0
                    ? list[0].classId
                    : ""
            );
        } catch (err) {
            setClassesError(
                err instanceof Error ? err.message : "Không thể tải danh sách lớp học phụ trách"
            );
        } finally {
            setIsLoadingClasses(false);
        }
    }, []);

    useEffect(() => {
        loadAssignedClasses();
    }, [loadAssignedClasses]);

    // Đánh số câu hỏi theo thứ tự trả về để hiển thị
    const indexedQuestions = useMemo(
        () => questions.map((q, i) => ({ ...q, index: i + 1 })),
        [questions]
    );

    const filteredQuestions = useMemo(() => {
        const keyword = searchBankQuery.trim().toLowerCase();
        if (!keyword) return indexedQuestions;
        return indexedQuestions.filter((q) => q.content?.toLowerCase().includes(keyword));
    }, [indexedQuestions, searchBankQuery]);

    const selectedQuestion = indexedQuestions.find((q) => q.questionId === selectedQuestionId);

    // ---- Kiểm tra dữ liệu & Validate thời gian đồng bộ với Backend ----
    const validate = (): string | null => {
        if (!title.trim()) {
            return "Vui lòng nhập tiêu đề bài kiểm tra.";
        }
        if (!selectedClassId) {
            return "Vui lòng chọn lớp học áp dụng cho bài kiểm tra.";
        }
        if (!startDate || !startTime) {
            return "Vui lòng chọn đầy đủ ngày và giờ bắt đầu ca thi.";
        }
        if (!endDate || !endTime) {
            return "Vui lòng chọn đầy đủ ngày và giờ kết thúc ca thi.";
        }

        const now = new Date();
        const start = new Date(toLocalDateTime(startDate, startTime));
        const end = new Date(toLocalDateTime(endDate, endTime));

        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return "Định dạng thời gian không hợp lệ.";
        }

        // Logic 1: Đồng bộ với if (request.getStartAt().isBefore(now)) của backend
        if (start < now) {
            return "Thời gian bắt đầu phải từ thời điểm hiện tại trở đi (không được ở trong quá khứ).";
        }

        // Logic 2: Đồng bộ với if (!request.getEndAt().isAfter(request.getStartAt()))
        if (end <= start) {
            return "Thời gian kết thúc bài thi phải diễn ra sau thời gian bắt đầu.";
        }

        if (!selectedQuestionId) {
            return "Vui lòng chọn một câu hỏi từ ngân hàng câu hỏi.";
        }

        return null;
    };

    const handleSubmit = async () => {
        setSubmitError(null);
        const error = validate();
        if (error) {
            setSubmitError(error);
            return;
        }

        setIsSubmitting(true);
        try {
            const result = await createExam({
                title: title.trim(),
                startAt: toLocalDateTime(startDate, startTime),
                endAt: toLocalDateTime(endDate, endTime),
                type: examType,
                questionId: selectedQuestionId!,
                classId: selectedClassId,
            });
            setCreatedExam(result);
        } catch (err) {
            setSubmitError(err instanceof Error ? err.message : "Tạo bài thi thất bại");
        } finally {
            setIsSubmitting(false);
        }
    };

    const resetForm = () => {
        setCreatedExam(null);
        setSubmitError(null);
        setTitle("");
        setExamType("EXAM");

        // Tự động sinh mốc thời gian an toàn mới
        const nextSchedule = getDefaultSchedule();
        setStartDate(nextSchedule.startDate);
        setStartTime(nextSchedule.startTime);
        setEndDate(nextSchedule.endDate);
        setEndTime(nextSchedule.endTime);

        setSelectedQuestionId(null);
        setSearchBankQuery("");
    };

    return (
        <div className="w-full font-sans text-[#0b1c30] antialiased pb-10">
            <main className="w-full max-w-5xl mx-auto py-6 px-4 sm:px-6 flex flex-col gap-6">
                {/* Top Welcome Banner */}
                <section className="relative overflow-hidden bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
                    <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-[#dce1ff]/30 blur-3xl pointer-events-none"></div>
                    <div className="absolute right-36 -bottom-16 w-48 h-48 rounded-full bg-[#6ffbbe]/20 blur-2xl pointer-events-none"></div>
                    <div className="relative z-10 flex items-center gap-4">
                        <div className="relative">
                            <div className="w-16 h-16 rounded-full bg-[#1e3a8a] text-white flex items-center justify-center shadow-md">
                                <span className="material-symbols-outlined text-[32px]">account_balance</span>
                            </div>
                            <span
                                className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-[#4edea3] ring-2 ring-white"
                                title="Đang trực tuyến"
                            ></span>
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="font-['Plus_Jakarta_Sans'] text-2xl lg:text-3xl text-[#00236f] tracking-tight font-bold">
                                    Xin chào Giảng viên
                                    {profile?.fullName || fallbackTeacherName
                                        ? ` ${profile?.fullName || fallbackTeacherName}`
                                        : ""}
                                </h1>
                                {profile?.teacherCode && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-[#dce9ff] text-[#444651] text-xs font-semibold">
                                        MSGV: {profile.teacherCode}
                                    </span>
                                )}
                            </div>
                            {profile?.subjectCode && (
                                <p className="text-sm text-[#515f74] mt-1">
                                    Môn phụ trách: {profile.subjectCode}
                                    {profile.subjectName ? ` - ${profile.subjectName}` : ""}
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                {/* Form Khởi Tạo Bài Thi Mới */}
                <section className="flex flex-col gap-6">
                    <div className="bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200">
                        <div className="pb-4 border-b border-slate-100 mb-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#dce1ff] text-[#00164e] text-xs font-bold uppercase tracking-wider">
                                Khởi tạo bài thi
                            </span>
                            <h2 className="font-['Plus_Jakarta_Sans'] text-2xl text-[#0b1c30] font-bold mt-1">
                                Thiết Lập Đề Thi &amp; Cấu Hình Phòng Thi Tự Luận
                            </h2>
                        </div>

                        {createdExam ? (
                            /* ---- Kết quả tạo bài thi thành công ---- */
                            <div className="mt-4 p-6 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col gap-4">
                                <div className="flex items-center gap-3">
                                    <span className="material-symbols-outlined text-[32px] text-emerald-600">check_circle</span>
                                    <div>
                                        <h3 className="text-lg font-bold text-emerald-800">
                                            {createdExam.message || "Tạo bài thi thành công"}
                                        </h3>
                                        <p className="text-xs text-emerald-700">
                                            Bài thi đã được lưu vào hệ thống. Passcode và thông tin chi tiết có thể xem trong mục Lịch sử bài thi đã tạo.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="px-6 py-2.5 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">add</span>
                                        Tạo bài thi khác
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <>
                                {/* Two Column Form */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
                                    {/* Left Column */}
                                    <div className="flex flex-col gap-4">
                                        <div className="p-5 rounded-2xl bg-[#eff4ff] border border-blue-100/50">
                                            <span className="text-sm text-[#00236f] font-bold flex items-center gap-2 mb-3">
                                                <span className="material-symbols-outlined text-[18px]">menu_book</span>
                                                Bước 1: Thông Tin Bài Thi
                                            </span>
                                            <div className="space-y-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-[#515f74] mb-1">
                                                        Tiêu đề bài kiểm tra *
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className={inputClass}
                                                        placeholder="VD: Kiểm tra giữa kỳ"
                                                        value={title}
                                                        onChange={(e) => setTitle(e.target.value)}
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-[#515f74] mb-1">
                                                        Môn học phụ trách
                                                    </label>
                                                    <input
                                                        type="text"
                                                        readOnly
                                                        className={`${inputClass} bg-slate-50 text-slate-600 cursor-not-allowed`}
                                                        value={
                                                            profile?.subjectCode
                                                                ? `${profile.subjectCode}${profile.subjectName ? ` - ${profile.subjectName}` : ""}`
                                                                : "Đang tải..."
                                                        }
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-[#515f74] mb-1">
                                                        Lớp học áp dụng *
                                                    </label>
                                                    <select
                                                        className={inputClass}
                                                        value={selectedClassId}
                                                        onChange={(e) => setSelectedClassId(e.target.value)}
                                                        disabled={isLoadingClasses || assignedClasses.length === 0}
                                                    >
                                                        {isLoadingClasses ? (
                                                            <option value="">Đang tải danh sách lớp...</option>
                                                        ) : assignedClasses.length === 0 ? (
                                                            <option value="">
                                                                Chưa có lớp học nào được phân công
                                                            </option>
                                                        ) : (
                                                            assignedClasses.map((cls) => (
                                                                <option key={cls.classId} value={cls.classId}>
                                                                    Lớp {cls.classCode}
                                                                </option>
                                                            ))
                                                        )}
                                                    </select>
                                                    {classesError && (
                                                        <p className="text-[11px] text-red-600 mt-1">
                                                            {classesError}
                                                        </p>
                                                    )}
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-[#515f74] mb-1">
                                                        Hình thức bài thi *
                                                    </label>
                                                    <select
                                                        className={inputClass}
                                                        value={examType}
                                                        onChange={(e) => setExamType(e.target.value as ExamType)}
                                                    >
                                                        {EXAM_TYPE_OPTIONS.map((o) => (
                                                            <option key={o.value} value={o.value}>
                                                                {o.label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Bước 2: Cấu hình ngày/giờ bắt đầu và kết thúc riêng biệt */}
                                        <div className="p-5 rounded-2xl bg-[#eff4ff] border border-blue-100/50">
                                            <span className="text-sm text-[#00236f] font-bold flex items-center gap-2 mb-3">
                                                <span className="material-symbols-outlined text-[18px]">timer</span>
                                                Bước 2: Cấu Hình Thời Gian Ca Thi
                                            </span>
                                            <div className="space-y-3">
                                                {/* Thời gian bắt đầu */}
                                                <div className="p-3 bg-white rounded-xl border border-slate-200">
                                                    <span className="block text-xs font-bold text-[#00236f] mb-2 flex items-center gap-1">
                                                        <span className="material-symbols-outlined text-[16px]">play_circle</span>
                                                        Bắt đầu làm bài *
                                                    </span>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-[#515f74] mb-1">
                                                                Ngày bắt đầu
                                                            </label>
                                                            <input
                                                                className={inputClass}
                                                                type="date"
                                                                min={minStartDate}
                                                                value={startDate}
                                                                onChange={(e) => handleStartDateChange(e.target.value)}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-[#515f74] mb-1">
                                                                Giờ bắt đầu
                                                            </label>
                                                            <input
                                                                className={inputClass}
                                                                type="time"
                                                                value={startTime}
                                                                onChange={(e) => setStartTime(e.target.value)}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Thời gian kết thúc */}
                                                <div className="p-3 bg-white rounded-xl border border-slate-200">
                                                    <span className="block text-xs font-bold text-[#00236f] mb-2 flex items-center gap-1">
                                                        <span className="material-symbols-outlined text-[16px]">stop_circle</span>
                                                        Kết thúc làm bài *
                                                    </span>
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-[#515f74] mb-1">
                                                                Ngày kết thúc
                                                            </label>
                                                            <input
                                                                className={inputClass}
                                                                type="date"
                                                                min={startDate || minStartDate}
                                                                value={endDate}
                                                                onChange={(e) => setEndDate(e.target.value)}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-[#515f74] mb-1">
                                                                Giờ kết thúc
                                                            </label>
                                                            <input
                                                                className={inputClass}
                                                                type="time"
                                                                value={endTime}
                                                                onChange={(e) => setEndTime(e.target.value)}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right Column: Bước 3 - Ngân hàng câu hỏi */}
                                    <div className="flex flex-col gap-4">
                                        <div className="p-5 rounded-2xl bg-[#eff4ff] border border-blue-100/50 flex flex-col gap-3">
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-[#00236f] font-bold flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-[18px]">inventory_2</span>
                                                    Bước 3: Chọn Câu Hỏi Từ Ngân Hàng
                                                </span>
                                                {!isLoadingQuestions && !questionsError && (
                                                    <span className="text-xs text-[#515f74] font-semibold">
                                                        {questions.length} câu hỏi
                                                    </span>
                                                )}
                                            </div>

                                            <div className="relative">
                                                <span className="material-symbols-outlined absolute left-3 top-2.5 text-[18px] text-slate-400">
                                                    search
                                                </span>
                                                <input
                                                    type="text"
                                                    placeholder="Tìm câu hỏi theo nội dung..."
                                                    value={searchBankQuery}
                                                    onChange={(e) => setSearchBankQuery(e.target.value)}
                                                    className="w-full pl-9 pr-3 py-2 bg-white rounded-xl text-xs text-[#0b1c30] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#00236f]"
                                                />
                                            </div>

                                            <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
                                                {isLoadingQuestions ? (
                                                    <div className="p-4 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500 flex items-center justify-center gap-2">
                                                        <span className="material-symbols-outlined text-[18px] animate-spin">refresh</span>
                                                        Đang tải ngân hàng câu hỏi...
                                                    </div>
                                                ) : questionsError ? (
                                                    <div className="p-4 text-center bg-red-50 rounded-xl border border-red-200 text-xs text-red-600 flex flex-col items-center gap-2">
                                                        <span>{questionsError}</span>
                                                        <button
                                                            type="button"
                                                            onClick={loadQuestions}
                                                            className="px-3 py-1 rounded-lg bg-white border border-red-200 font-semibold hover:bg-red-100 cursor-pointer"
                                                        >
                                                            Thử lại
                                                        </button>
                                                    </div>
                                                ) : filteredQuestions.length === 0 ? (
                                                    <div className="p-4 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
                                                        {questions.length === 0
                                                            ? "Ngân hàng câu hỏi của môn học chưa có câu hỏi nào."
                                                            : "Không tìm thấy câu hỏi phù hợp."}
                                                    </div>
                                                ) : (
                                                    filteredQuestions.map((q) => {
                                                        const isSelected = selectedQuestionId === q.questionId;
                                                        return (
                                                            <div
                                                                key={q.questionId}
                                                                onClick={() => setSelectedQuestionId(q.questionId)}
                                                                className={`p-3 rounded-xl border transition-all cursor-pointer ${isSelected
                                                                        ? "bg-[#dce9ff]/60 border-[#00236f] ring-1 ring-[#00236f]"
                                                                        : "bg-white border-slate-200 hover:border-blue-300"
                                                                    }`}
                                                            >
                                                                <div className="flex items-center justify-between mb-1.5">
                                                                    <span className="text-[11px] font-bold text-[#00236f] px-2 py-0.5 rounded bg-blue-100/70">
                                                                        Câu {q.index}
                                                                    </span>
                                                                    {isSelected && (
                                                                        <span className="material-symbols-outlined text-[18px] text-[#00236f]">
                                                                            check_circle
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-xs text-[#0b1c30] leading-relaxed line-clamp-3">
                                                                    {q.content}
                                                                </p>
                                                            </div>
                                                        );
                                                    })
                                                )}
                                            </div>

                                            <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/50 flex items-center text-xs text-[#00236f]">
                                                <span className="font-semibold flex items-center gap-1">
                                                    <span className="material-symbols-outlined text-[16px]">
                                                        {selectedQuestion ? "check_circle" : "radio_button_unchecked"}
                                                    </span>
                                                    Đã chọn: {selectedQuestion ? `Câu ${selectedQuestion.index}` : "Chưa chọn"}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Thông báo lỗi */}
                                {submitError && (
                                    <div className="mt-6 p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2">
                                        <span className="material-symbols-outlined text-[18px] shrink-0">error</span>
                                        <span>{submitError}</span>
                                    </div>
                                )}

                                {/* Form Action Buttons */}
                                <div className="flex flex-col sm:flex-row items-center justify-end gap-4 mt-6 pt-4 border-t border-slate-100">
                                    <button
                                        className="w-full sm:w-auto px-8 py-3 rounded-xl bg-[#00236f] hover:bg-[#1e3a8a] disabled:opacity-70 disabled:cursor-not-allowed text-white text-sm font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                                        type="button"
                                        onClick={handleSubmit}
                                        disabled={isSubmitting}
                                    >
                                        <span className={`material-symbols-outlined text-[20px] ${isSubmitting ? "animate-spin" : ""}`}>
                                            {isSubmitting ? "refresh" : "send"}
                                        </span>
                                        <span>{isSubmitting ? "Đang tạo bài thi..." : "Phát hành bài thi"}</span>
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
}
