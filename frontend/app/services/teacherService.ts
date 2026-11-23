import { fetchWithAuth } from './apiClient';

export interface TeacherProfileResponse {
  teacherId: string;
  teacherCode: string;
  fullName: string;
  email: string;
  subjectId: string;
  subjectCode: string;
}

export interface BankQuestionResponse {
  questionId: string;
  content: string;
  subjectId: string;
}

export type ExamType = 'EXAM' | 'QUIZ' | 'HOMEWORK';

export interface CreateExamRequest {
  title: string;
  /** LocalDateTime dạng YYYY-MM-DDTHH:mm:ss (không kèm múi giờ) */
  startAt: string;
  endAt: string;
  type: ExamType;
  questionId: string;
  subjectId: string;
}

export interface CreateExamResponse {
  examId: string;
  title: string;
  startAt: string;
  endAt: string;
  createdBy: string;
  createdAt: string;
  type: ExamType;
  status: 'PREPARE' | 'OPEN' | string;
  passcode: string;
  questionId: string;
  subjectId: string;
  message: string;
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
