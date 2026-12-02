import { fetchWithAuth } from './apiClient';

export type ExamStatus = 'OPEN' | 'PREPARE' | 'CLOSED';

export interface ListExamResponse {
  examId: string;
  title: string;
  type: string;
  startAt: string;
  endAt: string;
  status: ExamStatus | string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
}

export interface VerifyPasscodeRequest {
  examId: string;
  passcode: string;
}

export interface VerifyPasscodeResponse {
  valid: boolean;
  message?: string;
  examId?: string;
}

export interface SubmitExamRequest {
  questionId: string;
  content: string;
  wordCount: number;
}

export interface SubmitExamResponse {
  historyId: string;
  examId: string;
  statusSubmission: string;
  submittedAt: string;
  message: string;
}

export interface QuestionResponse {
  examId: string;
  questionId: string;
  content: string;
}

export interface HistoryExamResponse {
  historyId: string;
  examId: string;
  examTitle: string;
  subjectCode?: string;
  subjectName: string;
  score: number | null;
  feedback: string | null;
  statusSubmission: string;
  statusGrading: string;
  submissionAt?: string;
}

/**
 * Lấy danh sách lịch sử thi của sinh viên đã đăng nhập
 */
export async function getStudentExamHistory(): Promise<HistoryExamResponse[]> {
  const response = await fetchWithAuth('/api/v1/student/history', {
    method: 'GET',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(
      errorData?.message || `Không thể tải lịch sử bài thi (Mã lỗi: ${response.status})`
    );
  }

  return response.json();
}

/**
 * Lấy câu hỏi/đề bài thi của sinh viên theo examId
 */
export async function getExamQuestions(examId: string): Promise<QuestionResponse> {
  const response = await fetchWithAuth(`/api/v1/student/exams/${examId}/questions`, {
    method: 'GET',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(
      errorData?.message || `Không thể tải câu hỏi cho kỳ thi (Mã lỗi: ${response.status})`
    );
  }

  return response.json();
}

/**
 * Nộp bài thi của sinh viên
 */
export async function submitExam(
  examId: string,
  payload: SubmitExamRequest
): Promise<SubmitExamResponse> {
  const response = await fetchWithAuth(`/api/v1/student/exams/${examId}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(
      errorData?.message || `Nộp bài thi thất bại (Mã lỗi: ${response.status})`
    );
  }

  return response.json();
}

/**
 * Lấy danh sách kỳ thi mở hoặc chuẩn bị cho sinh viên
 */
export async function getStudentActiveExams(): Promise<ListExamResponse[]> {
  const response = await fetchWithAuth('/api/v1/student/exams', {
    method: 'GET',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(
      errorData?.message || `Không thể tải danh sách bài thi (Mã lỗi: ${response.status})`
    );
  }

  return response.json();
}

/**
 * Xác thực Passcode để vào phòng thi
 */
export async function verifyExamPasscode(
  examId: string,
  passcode: string
): Promise<VerifyPasscodeResponse> {
  const response = await fetchWithAuth(`/api/v1/student/exams/${examId}/join`, {
    method: 'POST',
    body: JSON.stringify({ examId, passcode }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    let msg = data?.message || data?.error || 'Mã passcode không chính xác hoặc kỳ thi chưa mở.';
    if (msg === 'The exam is over') {
      msg = 'Thời gian mở đề của ca thi này đã kết thúc.';
    } else if (msg === "The exam hasn't started yet") {
      msg = 'Ca thi này chưa đến giờ mở đề.';
    }
    throw new Error(msg);
  }

  return data;
}
