import * as XLSX from "xlsx";
import {
    DuplicateLookup,
    Gender,
    ManagedUser,
    ParsedImportRow,
    RoleName,
    validateImportRow,
} from "./types";

export const STUDENT_TEMPLATE_HEADERS = [
    "fullName",
    "dateOfBirth",
    "phoneNumber",
    "email",
    "sex",
    "identificationCard",
    "address",
    "status",
    "createdAt",
    "roleId",
    "studentCode",
    "majorId",
    "semester",
    "startYear",
    "endYear",
    "classId",
];

export const TEACHER_TEMPLATE_HEADERS = [
    "fullName",
    "dateOfBirth",
    "phoneNumber",
    "email",
    "sex",
    "identificationCard",
    "address",
    "status",
    "createdAt",
    "roleId",
    "teacherCode",
    "subjectId",
    "experience",
    "startYear",
    "endYear",
];

export const ADMIN_TEMPLATE_HEADERS = [
    "fullName",
    "dateOfBirth",
    "phoneNumber",
    "email",
    "sex",
    "identificationCard",
    "address",
    "status",
    "createdAt",
    "roleId",
];

const SAMPLE_STUDENT_ROWS = [
    {
        fullName: "Nguyễn Quang Hải",
        dateOfBirth: "15/10/2005",
        phoneNumber: "0825496595",
        email: "quanghai8921@gmail.com",
        sex: "MALE",
        identificationCard: "012345678912",
        address: "Tổ 5, khu vực 5, Phường Quang Trung, Quy Nhơn, Bình Định",
        status: "",
        createdAt: "",
        roleId: "",
        studentCode: "AI190054",
        majorId: "73c44493-1111-4222-8333-444444444401",
        semester: 1,
        startYear: 2026,
        endYear: 2030,
        classId: "null",
    },
    {
        fullName: "Lê Nguyễn Ánh Mai",
        dateOfBirth: "23/10/2005",
        phoneNumber: "0987337733",
        email: "lenguyenanhmai23@gmail.com",
        sex: "FEMALE",
        identificationCard: "088383755773",
        address: "Tổ 9, khu vực 10, Phường Quy Nhơn Nam, Gia Lai",
        status: "",
        createdAt: "",
        roleId: "",
        studentCode: "AI190034",
        majorId: "73c44493-1111-4222-8333-444444444401",
        semester: 1,
        startYear: 2026,
        endYear: 2030,
        classId: "null",
    },
];

const SAMPLE_TEACHER_ROWS = [
    {
        fullName: "Nguyễn Quang Minh",
        dateOfBirth: "15/10/2005",
        phoneNumber: "0825496444",
        email: "quangminh8921@gmail.com",
        sex: "MALE",
        identificationCard: "012345622322",
        address: "Tổ 5, khu vực 5, Phường Quang Trung, Quy Nhơn, Bình Định",
        status: "",
        createdAt: "",
        roleId: "",
        teacherCode: "IS100",
        subjectId: "4539659b-1111-4222-8333-444444444402",
        experience: 12,
        startYear: 2023,
        endYear: "null",
    },
    {
        fullName: "Lê Nguyễn Ánh Tuyết",
        dateOfBirth: "23/10/2005",
        phoneNumber: "0987337223",
        email: "lenguyenanhtuyet23@gmail.com",
        sex: "FEMALE",
        identificationCard: "088383755111",
        address: "Tổ 9, khu vực 10, Phường Quy Nhơn Nam, Gia Lai",
        status: "",
        createdAt: "",
        roleId: "",
        teacherCode: "SE102",
        subjectId: "14f5263d-1111-4222-8333-444444444403",
        experience: 25,
        startYear: 2022,
        endYear: "null",
    },
];

const SAMPLE_ADMIN_ROWS = [
    {
        fullName: "Hoàng Thị Lan Anh",
        dateOfBirth: "01/12/1992",
        phoneNumber: "0909888777",
        email: "anhhtl.admin@aicheck.edu.vn",
        sex: "FEMALE",
        identificationCard: "079192004433",
        address: "Quận 1, TP. Hồ Chí Minh",
        status: "",
        createdAt: "",
        roleId: "",
    },
];

export function downloadTemplateXlsx(role: RoleName = "STUDENT") {
    const headers =
        role === "STUDENT"
            ? STUDENT_TEMPLATE_HEADERS
            : role === "TEACHER"
            ? TEACHER_TEMPLATE_HEADERS
            : ADMIN_TEMPLATE_HEADERS;

    const rows =
        role === "STUDENT"
            ? SAMPLE_STUDENT_ROWS
            : role === "TEACHER"
            ? SAMPLE_TEACHER_ROWS
            : SAMPLE_ADMIN_ROWS;

    const wsData = XLSX.utils.json_to_sheet(rows, { header: headers });
    wsData["!cols"] = headers.map((h) => ({
        wch:
            h === "address"
                ? 42
                : h === "email" || h === "majorId" || h === "subjectId"
                ? 36
                : h === "fullName"
                ? 24
                : 16,
    }));

    const commonGuide = [
        { Cot: "fullName", Entity: "User", BatBuoc: "Có", MoTa: "Họ và tên đầy đủ" },
        { Cot: "dateOfBirth", Entity: "User", BatBuoc: "Có", MoTa: "Ngày sinh (DD/MM/YYYY hoặc YYYY-MM-DD)" },
        { Cot: "phoneNumber", Entity: "User", BatBuoc: "Có", MoTa: "Số điện thoại duy nhất (9-10 chữ số)" },
        { Cot: "email", Entity: "User", BatBuoc: "Có", MoTa: "Email duy nhất (dùng đăng ký tài khoản Keycloak)" },
        { Cot: "sex", Entity: "User", BatBuoc: "Có", MoTa: "MALE | FEMALE | OTHER" },
        { Cot: "identificationCard", Entity: "User", BatBuoc: "Có", MoTa: "Số CCCD/CMND duy nhất (9-12 chữ số)" },
        { Cot: "address", Entity: "User", BatBuoc: "Có", MoTa: "Địa chỉ liên hệ" },
        { Cot: "status", Entity: "User", BatBuoc: "Để trống", MoTa: "Hệ thống tự gán mặc định ACTIVE khi import" },
        { Cot: "createdAt", Entity: "User", BatBuoc: "Để trống", MoTa: "Hệ thống tự lấy thời gian hiện tại khi import" },
        { Cot: "roleId", Entity: "User -> Role", BatBuoc: "Để trống", MoTa: `Hệ thống tự gắn roleId của ${role} theo tab import` },
    ];

    const roleGuide =
        role === "STUDENT"
            ? [
                  { Cot: "studentCode", Entity: "Student", BatBuoc: "Có", MoTa: "Mã sinh viên duy nhất (tối đa 10 ký tự)" },
                  { Cot: "majorId", Entity: "Student -> Major", BatBuoc: "Có", MoTa: "UUID của chuyên ngành trong bảng Major" },
                  { Cot: "semester", Entity: "Student", BatBuoc: "Có", MoTa: "Học kỳ hiện tại (1 - 12)" },
                  { Cot: "startYear", Entity: "Student", BatBuoc: "Có", MoTa: "Năm nhập học (VD: 2026)" },
                  { Cot: "endYear", Entity: "Student", BatBuoc: "Có", MoTa: "Năm tốt nghiệp dự kiến (VD: 2030)" },
              ]
            : role === "TEACHER"
            ? [
                  { Cot: "teacherCode", Entity: "Teacher", BatBuoc: "Có", MoTa: "Mã giảng viên duy nhất (tối đa 10 ký tự)" },
                  { Cot: "subjectId", Entity: "Teacher -> Subject", BatBuoc: "Có", MoTa: "UUID của môn học trong bảng Subject" },
                  { Cot: "experience", Entity: "Teacher", BatBuoc: "Có", MoTa: "Số năm kinh nghiệm giảng dạy (>= 0)" },
                  { Cot: "startYear", Entity: "Teacher", BatBuoc: "Có", MoTa: "Năm bắt đầu công tác (VD: 2022)" },
                  { Cot: "endYear", Entity: "Teacher", BatBuoc: "Không", MoTa: "Năm kết thúc (để trống hoặc ghi null nếu đang công tác)" },
              ]
            : [];

    const wsGuide = XLSX.utils.json_to_sheet([...commonGuide, ...roleGuide]);
    wsGuide["!cols"] = [{ wch: 22 }, { wch: 22 }, { wch: 14 }, { wch: 52 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsData, role);
    XLSX.utils.book_append_sheet(wb, wsGuide, "HuongDan");

    XLSX.writeFile(wb, `AICheck_Mau_Import_${role}.xlsx`);
}

function normalizeString(val: unknown): string {
    if (val === null || val === undefined) return "";
    return String(val).trim();
}

function normalizeDate(val: unknown): string {
    if (val === null || val === undefined || val === "") return "";
    if (typeof val === "number") {
        const parsed = XLSX.SSF.parse_date_code(val);
        if (parsed && parsed.y && parsed.m && parsed.d) {
            const pad = (n: number) => String(n).padStart(2, "0");
            return `${parsed.y}-${pad(parsed.m)}-${pad(parsed.d)}`;
        }
    }
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    // Support DD/MM/YYYY or D/M/YYYY
    const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
        return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
    }
    return str;
}

function normalizeSex(val: unknown): Gender {
    const s = normalizeString(val).toUpperCase();
    if (s === "FEMALE" || s === "NU" || s === "NỮ" || s === "F") return "FEMALE";
    if (s === "OTHER" || s === "KHAC" || s === "KHÁC") return "OTHER";
    return "MALE";
}

function parseOptionalInt(val: unknown): number | undefined {
    const s = normalizeString(val);
    if (!s || s.toLowerCase() === "null") return undefined;
    const n = Number(s);
    return Number.isFinite(n) ? Math.trunc(n) : undefined;
}

function pickField(record: Record<string, unknown>, keys: string[]): unknown {
    const lowerMap = new Map<string, unknown>();
    for (const [k, v] of Object.entries(record)) {
        lowerMap.set(k.trim().toLowerCase().replace(/[\s_-]+/g, ""), v);
    }
    for (const key of keys) {
        const normalized = key.toLowerCase().replace(/[\s_-]+/g, "");
        if (lowerMap.has(normalized)) return lowerMap.get(normalized);
    }
    return undefined;
}

export function formatCurrentTimestamp(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
        now.getHours()
    )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export function revalidateImportRows(
    rows: ParsedImportRow[],
    existingUsers: ManagedUser[]
): ParsedImportRow[] {
    const existingEmails = new Set(existingUsers.map((u) => u.email.trim().toLowerCase()));
    const existingPhones = new Set(existingUsers.map((u) => u.phoneNumber.trim()));
    const existingIdCards = new Set(existingUsers.map((u) => u.identificationCard.trim()));
    const existingCodes = new Set<string>();

    existingUsers.forEach((u) => {
        if (u.student?.studentCode) existingCodes.add(u.student.studentCode.toUpperCase());
        if (u.teacher?.teacherCode) existingCodes.add(u.teacher.teacherCode.toUpperCase());
    });

    const batchEmails = new Map<string, number>();
    const batchPhones = new Map<string, number>();
    const batchIdCards = new Map<string, number>();
    const batchCodes = new Map<string, number>();

    rows.forEach((r) => {
        const emailLower = r.email.trim().toLowerCase();
        if (emailLower) batchEmails.set(emailLower, (batchEmails.get(emailLower) || 0) + 1);

        const phone = r.phoneNumber.trim();
        if (phone) batchPhones.set(phone, (batchPhones.get(phone) || 0) + 1);

        const idCard = r.identificationCard.trim();
        if (idCard) batchIdCards.set(idCard, (batchIdCards.get(idCard) || 0) + 1);

        const code =
            r.roleName === "STUDENT"
                ? (r.studentCode || "").trim().toUpperCase()
                : r.roleName === "TEACHER"
                ? (r.teacherCode || "").trim().toUpperCase()
                : "";
        if (code) batchCodes.set(code, (batchCodes.get(code) || 0) + 1);
    });

    const lookup: DuplicateLookup = {
        existingEmails,
        existingPhones,
        existingIdCards,
        existingCodes,
        batchEmails,
        batchPhones,
        batchIdCards,
        batchCodes,
    };

    return rows.map((row) => {
        const errors = validateImportRow(row, lookup);
        return {
            ...row,
            errors,
            selected: errors.length === 0 ? row.selected : false,
        };
    });
}

export async function parseUsersXlsxFile(
    file: File,
    targetRole: RoleName,
    existingUsers: ManagedUser[]
): Promise<ParsedImportRow[]> {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
        throw new Error("File Excel không có sheet dữ liệu nào.");
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "",
        raw: false, // Preserves formatted strings like DD/MM/YYYY and leading zeros in phone/CCCD
    });

    const nonEmptyRows = rawRows.filter((record) =>
        Object.values(record).some((v) => normalizeString(v) !== "")
    );

    if (nonEmptyRows.length === 0) {
        throw new Error("Sheet đầu tiên không có dòng dữ liệu nào.");
    }

    const nowStr = formatCurrentTimestamp();

    const mapped: ParsedImportRow[] = nonEmptyRows.map((record, idx) => {
        const parsedEndYear = parseOptionalInt(
            pickField(record, ["endYear", "endAt", "namKetThuc"])
        );

        return {
            rowNumber: idx + 2,
            fullName: normalizeString(pickField(record, ["fullName", "hoTen", "name"])),
            dateOfBirth: normalizeDate(pickField(record, ["dateOfBirth", "dob", "ngaySinh"])),
            phoneNumber: normalizeString(pickField(record, ["phoneNumber", "phone", "sdt"])),
            email: normalizeString(pickField(record, ["email", "mail"])),
            sex: normalizeSex(pickField(record, ["sex", "gender", "gioiTinh"])),
            identificationCard: normalizeString(
                pickField(record, ["identificationCard", "IdentificationCard", "cccd", "cmnd", "idCard"])
            ),
            address: normalizeString(pickField(record, ["address", "diaChi"])),
            // System-enforced defaults on import
            status: "ACTIVE",
            createdAt: nowStr,
            roleName: targetRole,
            // Student fields
            studentCode:
                targetRole === "STUDENT"
                    ? normalizeString(pickField(record, ["studentCode", "maSV", "mssv"])).toUpperCase()
                    : undefined,
            majorId:
                targetRole === "STUDENT"
                    ? normalizeString(pickField(record, ["majorId", "major_id"]))
                    : undefined,
            semester:
                targetRole === "STUDENT"
                    ? parseOptionalInt(pickField(record, ["semester", "hocKy", "ky"]))
                    : undefined,
            // Teacher fields
            teacherCode:
                targetRole === "TEACHER"
                    ? normalizeString(pickField(record, ["teacherCode", "maGV", "msgv"])).toUpperCase()
                    : undefined,
            subjectId:
                targetRole === "TEACHER"
                    ? normalizeString(pickField(record, ["subjectId", "subject_id"]))
                    : undefined,
            experience:
                targetRole === "TEACHER"
                    ? parseOptionalInt(pickField(record, ["experience", "kinhNghiem"]))
                    : undefined,
            // Shared years
            startYear:
                targetRole !== "ADMIN"
                    ? parseOptionalInt(pickField(record, ["startYear", "startAt", "namBatDau"]))
                    : undefined,
            endYear: targetRole !== "ADMIN" ? parsedEndYear ?? null : undefined,
            errors: [],
            selected: true,
        };
    });

    return revalidateImportRows(mapped, existingUsers);
}
