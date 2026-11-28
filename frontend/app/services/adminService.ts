import { fetchWithAuth } from "./apiClient";

export interface ImportStudentRowError {
    rowNumber: number;
    studentCode: string;
    field: string;
    value: string;
    message: string;
}

export interface ImportedStudentItem {
    studentId: string;
    studentCode: string;
    fullName: string;
    email: string;
}

export interface ImportStudentResponse {
    fileName: string;
    dryRun: boolean;
    totalRows: number;
    successCount: number;
    failedCount: number;
    errors: ImportStudentRowError[];
    importedStudents: ImportedStudentItem[];
}

export interface ImportTeacherRowError {
    rowNumber: number;
    teacherCode: string;
    field: string;
    value: string;
    message: string;
}

export interface ImportedTeacherItem {
    teacherId: string;
    teacherCode: string;
    fullName: string;
    email: string;
}

export interface ImportTeacherResponse {
    fileName: string;
    dryRun: boolean;
    totalRows: number;
    successCount: number;
    failedCount: number;
    errors: ImportTeacherRowError[];
    importedTeachers: ImportedTeacherItem[];
}

export interface ImportApiResult<T> {
    ok: boolean;
    status: number;
    data?: T;
    errorMessage?: string;
}

async function uploadExcelImport<T>(endpoint: string, file: File, dryRun: boolean): Promise<ImportApiResult<T>> {
    const formData = new FormData();
    formData.append("file", file);

    try {
        const response = await fetchWithAuth(`${endpoint}?dryRun=${dryRun ? "true" : "false"}`, {
            method: "POST",
            body: formData,
        });

        const contentType = response.headers.get("content-type") || "";
        const isJson = contentType.includes("application/json");
        const payload = isJson ? await response.json() : null;

        if (response.ok) {
            return {
                ok: true,
                status: response.status,
                data: payload as T,
            };
        }

        // 422 Unprocessable Entity returns structured ImportStudentResponse / ImportTeacherResponse with row errors
        if (response.status === 422 && payload) {
            return {
                ok: false,
                status: 422,
                data: payload as T,
                errorMessage: "File có dòng dữ liệu không hợp lệ. Vui lòng kiểm tra chi tiết lỗi bên dưới.",
            };
        }

        if (response.status === 403) {
            return {
                ok: false,
                status: 403,
                errorMessage: "Bạn không có quyền Admin để thực hiện chức năng import này.",
            };
        }

        const serverMsg =
            payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
                ? payload.message
                : `Import thất bại (HTTP ${response.status}).`;

        return {
            ok: false,
            status: response.status,
            errorMessage: serverMsg,
        };
    } catch (err) {
        return {
            ok: false,
            status: 0,
            errorMessage:
                err instanceof Error
                    ? `Không thể kết nối tới server: ${err.message}`
                    : "Không thể kết nối tới server.",
        };
    }
}

export async function importStudentsExcel(
    file: File,
    dryRun = false
): Promise<ImportApiResult<ImportStudentResponse>> {
    return uploadExcelImport<ImportStudentResponse>("/api/v1/admin/students/import", file, dryRun);
}

export async function importTeachersExcel(
    file: File,
    dryRun = false
): Promise<ImportApiResult<ImportTeacherResponse>> {
    return uploadExcelImport<ImportTeacherResponse>("/api/v1/admin/teachers/import", file, dryRun);
}

export interface SimplePageResponse<T> {
    items: T[];
    page: number;
    size: number;
    totalElements: number;
    totalPages: number;
}

export interface AdminStudentResponse {
    userId: string;
    fullName: string;
    dateOfBirth: string;
    phoneNumber: string;
    email: string;
    sex: string;
    identificationCard: string;
    address: string;
    status: string;
    createdAt: string;
    studentCode: string;
    majorId: string;
    majorCode: string;
    majorName: string;
    semester: number;
    startYear: number;
    endYear: number;
    classId: string | null;
    classCode: string | null;
}

export interface AdminTeacherResponse {
    userId: string;
    fullName: string;
    dateOfBirth: string;
    phoneNumber: string;
    email: string;
    sex: string;
    identificationCard: string;
    address: string;
    status: string;
    createdAt: string;
    teacherCode: string;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    experience: number;
    startYear: number;
    endYear: number | null;
}

export interface UpdateUserStatusResponse {
    userId: string;
    fullName: string;
    email: string;
    previousStatus: string;
    status: "ACTIVE" | "INACTIVE" | "LOCKED";
    keycloakEnabled: boolean;
}

export interface AdminMajorResponse {
    majorId: string;
    majorCode: string;
    majorName: string;
}

export interface AdminClassSchoolResponse {
    classId: string;
    classCode: string;
}

export interface AssignClassToStudentsResponse {
    classId: string;
    classCode: string;
    updatedCount: number;
    studentIds: string[];
}

export interface AssignClassesToTeacherResponse {
    teacherId: string;
    teacherCode: string;
    fullName: string | null;
    assignedCount: number;
    classes: AdminClassSchoolResponse[];
}

export interface AssignSubjectsToMajorResponse {
    majorId: string;
    majorCode: string;
    majorName: string;
    assignedCount: number;
    subjects: AdminSubjectResponse[];
}

export interface AdminSubjectResponse {
    subjectId: string;
    subjectCode: string;
    subjectName: string;
}

export interface AdminBankQuestionResponse {
    questionId: string;
    content: string;
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    createdAt: string;
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
    try {
        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
            const payload = await response.json();
            if (payload && typeof payload.message === "string" && payload.message.trim()) {
                return payload.message;
            }
        }
    } catch {
        // ignore JSON parse failure
    }
    return fallback;
}

export async function fetchAdminStudents(
    page = 0,
    size = 10
): Promise<SimplePageResponse<AdminStudentResponse>> {
    const response = await fetchWithAuth(`/api/v1/admin/students?page=${page}&size=${size}`, {
        method: "GET",
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách sinh viên (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminTeachers(
    page = 0,
    size = 10
): Promise<SimplePageResponse<AdminTeacherResponse>> {
    const response = await fetchWithAuth(`/api/v1/admin/teachers?page=${page}&size=${size}`, {
        method: "GET",
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách giảng viên (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function updateAdminUserStatus(
    userId: string,
    status: "ACTIVE" | "INACTIVE" | "LOCKED"
): Promise<UpdateUserStatusResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/users/${userId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Cập nhật trạng thái thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminMajors(): Promise<AdminMajorResponse[]> {
    const response = await fetchWithAuth(`/api/v1/admin/majors`, {
        method: "GET",
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách ngành học (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function createAdminMajor(
    majorCode: string,
    majorName: string
): Promise<AdminMajorResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/majors`, {
        method: "POST",
        body: JSON.stringify({ majorCode, majorName }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Tạo ngành học mới thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminClasses(): Promise<AdminClassSchoolResponse[]> {
    const response = await fetchWithAuth(`/api/v1/admin/classes`, {
        method: "GET",
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách lớp học (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function createAdminClass(classCode: string): Promise<AdminClassSchoolResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/classes`, {
        method: "POST",
        body: JSON.stringify({ classCode }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Tạo lớp học mới thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function assignClassToStudents(
    classId: string,
    studentIds: string[]
): Promise<AssignClassToStudentsResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/students/assign-class`, {
        method: "PATCH",
        body: JSON.stringify({ classId, studentIds }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Gán lớp cho sinh viên thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminStudentsByMajor(
    majorId: string,
    page = 0,
    size = 10
): Promise<SimplePageResponse<AdminStudentResponse>> {
    const response = await fetchWithAuth(
        `/api/v1/admin/majors/${majorId}/students?page=${page}&size=${size}`,
        {
            method: "GET",
        }
    );
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách sinh viên theo ngành (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminSubjects(): Promise<AdminSubjectResponse[]> {
    const response = await fetchWithAuth(`/api/v1/admin/subjects`, {
        method: "GET",
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách môn học (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function createAdminSubject(
    subjectCode: string,
    subjectName: string
): Promise<AdminSubjectResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/subjects`, {
        method: "POST",
        body: JSON.stringify({ subjectCode, subjectName }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Tạo môn học mới thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminQuestionsBySubject(
    subjectId: string,
    page = 0,
    size = 10
): Promise<SimplePageResponse<AdminBankQuestionResponse>> {
    const response = await fetchWithAuth(
        `/api/v1/admin/subjects/${subjectId}/questions?page=${page}&size=${size}`,
        {
            method: "GET",
        }
    );
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách câu hỏi theo môn học (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function createAdminBankQuestion(
    subjectId: string,
    content: string
): Promise<AdminBankQuestionResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/subjects/${subjectId}/questions`, {
        method: "POST",
        body: JSON.stringify({ content }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Tạo câu hỏi mới thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function updateAdminBankQuestion(
    questionId: string,
    content: string
): Promise<AdminBankQuestionResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/questions/${questionId}`, {
        method: "PATCH",
        body: JSON.stringify({ content }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Cập nhật câu hỏi thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminClassesByTeacher(
    teacherId: string
): Promise<AdminClassSchoolResponse[]> {
    const response = await fetchWithAuth(`/api/v1/admin/teachers/${teacherId}/classes`, {
        method: "GET",
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách lớp của giảng viên (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function assignClassesToTeacher(
    teacherId: string,
    classIds: string[]
): Promise<AssignClassesToTeacherResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/teachers/${teacherId}/classes`, {
        method: "PUT",
        body: JSON.stringify({ classIds }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Phân công lớp cho giảng viên thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function fetchAdminSubjectsByMajor(
    majorId: string
): Promise<AdminSubjectResponse[]> {
    const response = await fetchWithAuth(`/api/v1/admin/majors/${majorId}/subjects`, {
        method: "GET",
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Không thể tải danh sách môn học của ngành (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}

export async function assignSubjectsToMajor(
    majorId: string,
    subjectIds: string[]
): Promise<AssignSubjectsToMajorResponse> {
    const response = await fetchWithAuth(`/api/v1/admin/majors/${majorId}/subjects`, {
        method: "PUT",
        body: JSON.stringify({ subjectIds }),
    });
    if (!response.ok) {
        const msg = await parseErrorMessage(
            response,
            `Gán môn học cho ngành thất bại (HTTP ${response.status}).`
        );
        throw new Error(msg);
    }
    return response.json();
}
