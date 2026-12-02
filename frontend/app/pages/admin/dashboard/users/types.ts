export type RoleName = "STUDENT" | "TEACHER" | "ADMIN";
export type UserStatus = "ACTIVE" | "INACTIVE" | "LOCKED";
export type Gender = "MALE" | "FEMALE" | "OTHER";

/**
 * Mirrors backend entities:
 * - User (userId [UUID], fullName, dateOfBirth, phoneNumber, email, sex, identificationCard, address, status, createdAt, role -> roleId)
 * - Role (roleId [UUID], roleName)
 * - Student (studentId = userId, studentCode, majorId, semester, startAt [startYear], endAt [endYear], classSchool?)
 * - Teacher (teacherId = userId, teacherCode, subjectId, experience, startAt [startYear], endAt [endYear], classSchools?)
 */
export interface StudentProfile {
    studentCode: string; // max 10, unique
    majorId: string; // Major.majorId (UUID)
    majorCode?: string;
    majorName?: string;
    semester: number; // Short (1..12)
    startYear: number; // Integer
    endYear: number; // Integer
    classCode?: string; // Optional on initial import
}

export interface TeacherProfile {
    teacherCode: string; // max 10, unique
    subjectId: string; // Subject.subjectId (UUID)
    subjectCode?: string;
    subjectName?: string;
    experience: number; // Integer (years)
    startYear: number; // Integer
    endYear?: number | null; // Nullable Integer
    classCodes?: string[]; // Set<ClassSchool>
}

export interface ManagedUser {
    userId: string; // UUID
    fullName: string;
    dateOfBirth: string; // YYYY-MM-DD (mapped to LocalDateTime on backend)
    phoneNumber: string; // max 10, unique
    email: string; // max 255, unique
    sex: Gender; // max 10
    identificationCard: string; // max 12, unique
    address: string;
    status: UserStatus; // max 20 (default ACTIVE on import)
    createdAt: string; // default current timestamp on import
    roleName: RoleName;
    student?: StudentProfile;
    teacher?: TeacherProfile;
}

export interface ParsedImportRow {
    rowNumber: number;
    fullName: string;
    dateOfBirth: string;
    phoneNumber: string;
    email: string;
    sex: Gender;
    identificationCard: string;
    address: string;
    status: UserStatus; // Always defaulted to ACTIVE on import
    createdAt: string; // Auto-populated current time
    roleName: RoleName; // Assigned from selected Role import tab
    // Student fields (when tab = STUDENT)
    studentCode?: string;
    majorId?: string;
    semester?: number;
    // Teacher fields (when tab = TEACHER)
    teacherCode?: string;
    subjectId?: string;
    experience?: number;
    // Shared academic years
    startYear?: number;
    endYear?: number | null;
    // Validation
    errors: string[];
    selected: boolean;
}

export const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const INITIAL_MOCK_USERS: ManagedUser[] = [
    {
        userId: "11111111-1111-4111-8111-111111111101",
        fullName: "Nguyễn Quang Hải",
        dateOfBirth: "2005-10-15",
        phoneNumber: "0825496595",
        email: "quanghai8921@gmail.com",
        sex: "MALE",
        identificationCard: "012345678912",
        address: "Tổ 5, khu vực 5, Phường Quang Trung, Quy Nhơn, Bình Định",
        status: "ACTIVE",
        createdAt: "2026-09-01 08:15:00",
        roleName: "STUDENT",
        student: {
            studentCode: "AI190054",
            majorId: "73c44493-1111-4222-8333-444444444401",
            majorCode: "AI",
            majorName: "Trí tuệ nhân tạo",
            semester: 1,
            startYear: 2026,
            endYear: 2030,
        },
    },
    {
        userId: "11111111-1111-4111-8111-111111111102",
        fullName: "Lê Nguyễn Ánh Mai",
        dateOfBirth: "2005-10-23",
        phoneNumber: "0987337733",
        email: "lenguyenanhmai23@gmail.com",
        sex: "FEMALE",
        identificationCard: "088383755773",
        address: "Tổ 9, khu vực 10, Phường Quy Nhơn Nam, Gia Lai",
        status: "ACTIVE",
        createdAt: "2026-09-02 09:30:00",
        roleName: "STUDENT",
        student: {
            studentCode: "AI190034",
            majorId: "73c44493-1111-4222-8333-444444444401",
            majorCode: "AI",
            majorName: "Trí tuệ nhân tạo",
            semester: 1,
            startYear: 2026,
            endYear: 2030,
        },
    },
    {
        userId: "11111111-1111-4111-8111-111111111103",
        fullName: "Nguyễn Quang Minh",
        dateOfBirth: "2005-10-15",
        phoneNumber: "0825496444",
        email: "quangminh8921@gmail.com",
        sex: "MALE",
        identificationCard: "012345622322",
        address: "Tổ 5, khu vực 5, Phường Quang Trung, Quy Nhơn, Bình Định",
        status: "ACTIVE",
        createdAt: "2026-08-15 10:00:00",
        roleName: "TEACHER",
        teacher: {
            teacherCode: "IS100",
            subjectId: "4539659b-1111-4222-8333-444444444402",
            subjectCode: "IS100",
            experience: 12,
            startYear: 2023,
            endYear: null,
            classCodes: [],
        },
    },
    {
        userId: "11111111-1111-4111-8111-111111111104",
        fullName: "Lê Nguyễn Ánh Tuyết",
        dateOfBirth: "2005-10-23",
        phoneNumber: "0987337223",
        email: "lenguyenanhtuyet23@gmail.com",
        sex: "FEMALE",
        identificationCard: "088383755111",
        address: "Tổ 9, khu vực 10, Phường Quy Nhơn Nam, Gia Lai",
        status: "ACTIVE",
        createdAt: "2026-08-20 14:20:00",
        roleName: "TEACHER",
        teacher: {
            teacherCode: "SE102",
            subjectId: "14f5263d-1111-4222-8333-444444444403",
            subjectCode: "SE102",
            experience: 25,
            startYear: 2022,
            endYear: null,
            classCodes: [],
        },
    },
    {
        userId: "11111111-1111-4111-8111-111111111105",
        fullName: "Đỗ Văn Quản Trị",
        dateOfBirth: "1988-01-10",
        phoneNumber: "0901000999",
        email: "admin@aicheck.edu.vn",
        sex: "MALE",
        identificationCard: "001088000111",
        address: "Quận Ba Đình, Hà Nội",
        status: "ACTIVE",
        createdAt: "2026-08-01 07:00:00",
        roleName: "ADMIN",
    },
];

export interface DuplicateLookup {
    existingEmails: Set<string>;
    existingPhones: Set<string>;
    existingIdCards: Set<string>;
    existingCodes: Set<string>;
    batchEmails: Map<string, number>;
    batchPhones: Map<string, number>;
    batchIdCards: Map<string, number>;
    batchCodes: Map<string, number>;
}

export function validateImportRow(
    row: Omit<ParsedImportRow, "errors">,
    lookup: DuplicateLookup
): string[] {
    const errors: string[] = [];

    if (!row.fullName.trim()) {
        errors.push("Thiếu họ tên (fullName)");
    }

    if (!row.dateOfBirth.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(row.dateOfBirth.trim())) {
        errors.push("Ngày sinh không hợp lệ (hỗ trợ DD/MM/YYYY hoặc YYYY-MM-DD)");
    }

    const phone = row.phoneNumber.trim();
    if (!phone) {
        errors.push("Thiếu SĐT (phoneNumber)");
    } else if (!/^\d{9,10}$/.test(phone)) {
        errors.push("SĐT phải gồm 9-10 chữ số (VARCHAR(10))");
    } else {
        if (lookup.existingPhones.has(phone)) {
            errors.push("SĐT đã tồn tại trong hệ thống");
        }
        if ((lookup.batchPhones.get(phone) || 0) > 1) {
            errors.push("SĐT bị trùng trong file Excel");
        }
    }

    const emailLower = row.email.trim().toLowerCase();
    if (!emailLower || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
        errors.push("Email không hợp lệ");
    } else {
        if (lookup.existingEmails.has(emailLower)) {
            errors.push("Email đã tồn tại trong hệ thống");
        }
        if ((lookup.batchEmails.get(emailLower) || 0) > 1) {
            errors.push("Email bị trùng trong file Excel");
        }
    }

    const idCard = row.identificationCard.trim();
    if (!idCard) {
        errors.push("Thiếu CCCD (identificationCard)");
    } else if (!/^\d{9,12}$/.test(idCard)) {
        errors.push("CCCD phải gồm 9-12 chữ số (VARCHAR(12))");
    } else {
        if (lookup.existingIdCards.has(idCard)) {
            errors.push("CCCD đã tồn tại trong hệ thống");
        }
        if ((lookup.batchIdCards.get(idCard) || 0) > 1) {
            errors.push("CCCD bị trùng trong file Excel");
        }
    }

    if (!row.address.trim()) {
        errors.push("Thiếu địa chỉ (address)");
    }

    if (row.roleName === "STUDENT") {
        const code = (row.studentCode || "").trim().toUpperCase();
        if (!code) {
            errors.push("Sinh viên bắt buộc có studentCode");
        } else if (code.length > 10) {
            errors.push("studentCode tối đa 10 ký tự");
        } else {
            if (lookup.existingCodes.has(code)) errors.push(`Mã SV ${code} đã tồn tại`);
            if ((lookup.batchCodes.get(code) || 0) > 1)
                errors.push(`Mã SV ${code} bị trùng trong file`);
        }

        const majorId = (row.majorId || "").trim();
        if (!majorId) {
            errors.push("Sinh viên bắt buộc có majorId (UUID)");
        } else if (!UUID_REGEX.test(majorId)) {
            errors.push("majorId không đúng định dạng UUID");
        }

        if (!row.semester || row.semester < 1 || row.semester > 12) {
            errors.push("Học kỳ (semester) phải từ 1 đến 12");
        }

        if (!row.startYear || !row.endYear || row.endYear < row.startYear) {
            errors.push("startYear / endYear không hợp lệ");
        }
    }

    if (row.roleName === "TEACHER") {
        const code = (row.teacherCode || "").trim().toUpperCase();
        if (!code) {
            errors.push("Giảng viên bắt buộc có teacherCode");
        } else if (code.length > 10) {
            errors.push("teacherCode tối đa 10 ký tự");
        } else {
            if (lookup.existingCodes.has(code)) errors.push(`Mã GV ${code} đã tồn tại`);
            if ((lookup.batchCodes.get(code) || 0) > 1)
                errors.push(`Mã GV ${code} bị trùng trong file`);
        }

        const subjectId = (row.subjectId || "").trim();
        if (!subjectId) {
            errors.push("Giảng viên bắt buộc có subjectId (UUID)");
        } else if (!UUID_REGEX.test(subjectId)) {
            errors.push("subjectId không đúng định dạng UUID");
        }

        if (row.experience === undefined || row.experience < 0) {
            errors.push("Giảng viên bắt buộc có số năm kinh nghiệm (experience >= 0)");
        }

        if (!row.startYear) {
            errors.push("Giảng viên bắt buộc có startYear");
        }

        if (row.endYear !== null && row.endYear !== undefined && row.startYear && row.endYear < row.startYear) {
            errors.push("endYear phải lớn hơn hoặc bằng startYear");
        }
    }

    return errors;
}
