import { fetchWithAuth } from './apiClient';

export interface TeacherProfileResponse {
  teacherId: string;
  teacherCode: string;
  fullName: string;
  email: string;
  subjectId: string;
  subjectCode: string;
  subjectName?: string;
}

export interface BankQuestionResponse {
  questionId: string;
  content: string;
  subjectId: string;
}

export interface TeacherClassResponse {
  classId: string;
  classCode: string;
}

export type ExamType = 'EXAM' | 'QUIZ' | 'HOMEWORK';

export interface CreateExamRequest {
  title: string;
  /** LocalDateTime dạng YYYY-MM-DDTHH:mm:ss (không kèm múi giờ) */
  startAt: string;
  endAt: string;
  type: ExamType;
  questionId: string;
  classId: string;
}

export interface CreateExamResponse {
  examId: string;
  message: string;
}

export interface HistoryCreateExamResponse {
  examId: string;
  title: string;
  startAt: string;
  endAt: string;
  createdBy: string;
  createdAt: string;
  type: ExamType | string;
  status: string;
  passcode: string;
  questionId: string;
  content: string;
  subjectCode: string;
  message?: string;
}

export interface UpdateStatusExamRequest {
  status: 'OPEN' | 'PREPARE' | 'CLOSED' | string;
}

export interface UpdateStatusExamResponse {
  examId: string;
  message: string;
}

export interface ReceiveExamOfStudentResponse {
  historyId: string | null;
  studentId: string;
  studentCode: string;
  fullName: string;
  statusJoin: string | null;
  joinAt: string | null;
  statusSubmission: 'SUBMITTED' | 'NOT_SUBMITTED' | string;
  submissionAt: string | null;
  statusGrading: 'PENDING' | 'UNGRADED' | 'GRADED' | string | null;
  score: number | null;
  gradeAt: string | null;
  reportId: string | null;
  statusFlag: 'SAFE' | 'SUSPECTED' | 'FLAGGED' | string | null;
}

export interface GradeSubmissionRequest {
  score: number;
  feedback: string;
}

export interface GradeSubmissionResponse {
  historyId: string;
  score: number;
  feedback: string;
  statusGrading: string;
  gradeAt: string;
  gradedByLecturer: string;
  message: string;
}

export interface HistoryGradedExamResponse {
  historyId: string;
  examId: string;
  examTitle: string;
  classCode: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  score: number;
  feedback: string;
  statusGrading: string;
  gradeAt: string;
}

export interface DetailAnswerOfStudentResponse {
  answerId: string;
  content: string | null;
  wordCount: number | null;
  reportId: string | null;
  statusFlag: 'SAFE' | 'SUSPECTED' | 'FLAGGED' | string | null;
  perplexity: string | null;
  burstiness: string | null;
  stylometryId: string | null;
  vocabulary: string | null;
  mistake: string | null;
  grammar: string | null;
  express: string | null;
}

async function throwApiError(response: Response, fallback: string): Promise<never> {
  const errorData = await response.json().catch(() => null);
  throw new Error(errorData?.message || `${fallback} (Mã lỗi: ${response.status})`);
}

/**
 * Lấy thông tin hồ sơ và môn học phụ trách của giảng viên đang đăng nhập
 */
export async function getTeacherProfile(): Promise<TeacherProfileResponse> {
  const response = await fetchWithAuth('/api/v1/teacher/profile-teacher', {
    method: 'GET',
  });

  if (!response.ok) {
    await throwApiError(response, 'Không thể tải thông tin hồ sơ giảng viên');
  }

  return response.json();
}

/**
 * Lấy danh sách câu hỏi trong ngân hàng thuộc môn giảng viên đang phụ trách (xác định từ JWT)
 */
export async function getBankQuestions(): Promise<BankQuestionResponse[]> {
  const response = await fetchWithAuth('/api/v1/teacher/bank-question', {
    method: 'GET',
  });

  if (!response.ok) {
    await throwApiError(response, 'Không thể tải ngân hàng câu hỏi');
  }

  return response.json();
}

/**
 * Lấy danh sách lớp học mà giảng viên đang phụ trách (xác định từ JWT)
 */
export async function getTeacherClasses(): Promise<TeacherClassResponse[]> {
  const response = await fetchWithAuth('/api/v1/teacher/classes', {
    method: 'GET',
  });

  if (!response.ok) {
    await throwApiError(response, 'Không thể tải danh sách lớp học phụ trách');
  }

  return response.json();
}

/**
 * Tạo bài thi mới (passcode do backend tự sinh)
 */
export async function createExam(payload: CreateExamRequest): Promise<CreateExamResponse> {
  const response = await fetchWithAuth('/api/v1/teacher/create-exam', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    await throwApiError(response, 'Tạo bài thi thất bại');
  }

  return response.json();
}

/**
 * Lấy danh sách lịch sử bài kiểm tra đã tạo của giảng viên
 */
export async function getHistoryCreateExam(): Promise<HistoryCreateExamResponse[]> {
  const response = await fetchWithAuth('/api/v1/teacher/history/create-exam', {
    method: 'GET',
  });

  if (!response.ok) {
    await throwApiError(response, 'Không thể tải lịch sử bài kiểm tra đã tạo');
  }

  return response.json();
}

/**
 * Cập nhật trạng thái bài kiểm tra (OPEN, PREPARE, CLOSED)
 */
export async function updateStatusExam(
  examId: string,
  payload: UpdateStatusExamRequest
): Promise<UpdateStatusExamResponse> {
  const response = await fetchWithAuth(`/api/v1/teacher/history/create-exam/${examId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    await throwApiError(response, 'Cập nhật trạng thái bài kiểm tra thất bại');
  }

  return response.json();
}

/**
 * Lấy danh sách toàn bộ sinh viên thuộc lớp của kỳ thi kèm trạng thái nộp bài, chấm điểm và cờ AI
 * (Chỉ cho phép sau khi kỳ thi đã hết giờ)
 */
export async function getStudentSubmissions(
  examId: string
): Promise<ReceiveExamOfStudentResponse[]> {
  const response = await fetchWithAuth(`/api/v1/teacher/exams/${examId}/submissions`, {
    method: 'GET',
  });

  if (!response.ok) {
    await throwApiError(response, 'Không thể tải danh sách bài nộp của sinh viên');
  }

  return response.json();
}

/**
 * Giảng viên chấm điểm và nhập nhận xét cho bài kiểm tra đã nộp (hỗ trợ gọi lại để sửa điểm)
 */
export async function gradeSubmission(
  historyId: string,
  payload: GradeSubmissionRequest
): Promise<GradeSubmissionResponse> {
  const response = await fetchWithAuth(`/api/v1/teacher/submissions/${historyId}/grade`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    await throwApiError(response, 'Chấm điểm bài kiểm tra thất bại');
  }

  return response.json();
}

/**
 * Lấy lịch sử các bài kiểm tra mà giảng viên đã chấm (tùy chọn lọc theo examId)
 */
export async function getHistoryGradedExam(
  examId?: string
): Promise<HistoryGradedExamResponse[]> {
  const query = examId ? `?examId=${encodeURIComponent(examId)}` : '';
  const response = await fetchWithAuth(`/api/v1/teacher/history/graded-exam${query}`, {
    method: 'GET',
  });

  if (!response.ok) {
    await throwApiError(response, 'Không thể tải lịch sử bài kiểm tra đã chấm');
  }

  return response.json();
}

/**
 * Lấy chi tiết bài làm, báo cáo AI (ReportAI) và đặc trưng văn phong (Stylometry) của 1 bài nộp
 */
export async function getSubmissionAIReport(
  historyId: string
): Promise<DetailAnswerOfStudentResponse> {
  const response = await fetchWithAuth(`/api/v1/teacher/submissions/${historyId}/ai-report`, {
    method: 'GET',
  });

  if (!response.ok) {
    await throwApiError(response, 'Không thể tải chi tiết báo cáo AI và Stylometry');
  }

  return response.json();
}
