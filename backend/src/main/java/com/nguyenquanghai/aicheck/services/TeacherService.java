package com.nguyenquanghai.aicheck.services;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.nguyenquanghai.aicheck.common.enums.ExamStatus;
import com.nguyenquanghai.aicheck.common.enums.ExamType;
import com.nguyenquanghai.aicheck.common.enums.GradingStatus;
import com.nguyenquanghai.aicheck.common.enums.SubmissionStatus;
import com.nguyenquanghai.aicheck.common.utils.SecurityUtils;
import com.nguyenquanghai.aicheck.dto.request.teacher.CreateExamRequest;
import com.nguyenquanghai.aicheck.dto.request.teacher.GradeSubmissionRequest;
import com.nguyenquanghai.aicheck.dto.request.teacher.UpdateStatusExamRequest;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminClassSchoolResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.ListBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.CreateExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.DetailAnswerOfStudentResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.GradeSubmissionResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.HistoryCreateExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.HistoryGradedExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.ReceiveExamOfStudentResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.TeacherProfileResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.UpdateStatusExamResponse;
import com.nguyenquanghai.aicheck.entity.BankQuestion;
import com.nguyenquanghai.aicheck.entity.ClassSchool;
import com.nguyenquanghai.aicheck.entity.Exam;
import com.nguyenquanghai.aicheck.entity.History;
import com.nguyenquanghai.aicheck.entity.Subject;
import com.nguyenquanghai.aicheck.entity.Teacher;
import com.nguyenquanghai.aicheck.repository.BankQuestionRepository;
import com.nguyenquanghai.aicheck.repository.ClassSchoolRepository;
import com.nguyenquanghai.aicheck.repository.ExamRepository;
import com.nguyenquanghai.aicheck.repository.HistoryRepository;
import com.nguyenquanghai.aicheck.repository.StudentAnswerRepository;
import com.nguyenquanghai.aicheck.repository.TeacherRepository;

import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class TeacherService {

    private final BankQuestionRepository bankQuestionRepository;
    private final TeacherRepository teacherRepository;
    private final ExamRepository examRepository;
    private final ClassSchoolRepository classSchoolRepository;
    private final HistoryRepository historyRepository;
    private final StudentAnswerRepository studentAnswerRepository;

    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional(readOnly = true)
    public List<ListBankQuestionResponse> getListBankQuestion() {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();
        return bankQuestionRepository.findBankQuestionsByTeacherId(currentTeacherId);
    }

    @Transactional(readOnly = true)
    public List<AdminClassSchoolResponse> getAssignedClasses() {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();
        if (!teacherRepository.existsById(currentTeacherId)) {
            throw new EntityNotFoundException("Teacher not found");
        }
        return classSchoolRepository.findClassesByTeacherIdForAdmin(currentTeacherId);
    }

    @Transactional
    public CreateExamResponse createExam(CreateExamRequest request) {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();

        Teacher teacher = teacherRepository.findById(currentTeacherId)
                .orElseThrow(() -> new EntityNotFoundException("Teacher not found"));

        if (request.getClassId() == null) {
            throw new IllegalArgumentException("classId must not be null");
        }

        ClassSchool classSchool = classSchoolRepository.findById(request.getClassId())
                .orElseThrow(() -> new EntityNotFoundException("Class not found"));

        boolean isAssigned = teacher.getClassSchools().stream()
                .anyMatch(c -> c.getClassId().equals(request.getClassId()));
        if (!isAssigned) {
            throw new IllegalArgumentException("Teacher is not assigned to this class");
        }

        LocalDateTime now = LocalDateTime.now();
        if (!request.getEndAt().isAfter(request.getStartAt())) {
            throw new IllegalArgumentException("endAt must be after startAt");
        }
        if (request.getStartAt().isBefore(now)) {
            throw new IllegalArgumentException("StartAt must be after now");
        }
        ExamType type = ExamType.valueOf(request.getType().trim().toUpperCase());

        Subject subject = teacher.getSubject();
        if (subject == null) {
            throw new IllegalStateException("Giảng viên chưa được gán môn học phụ trách");
        }

        if (request.getQuestionId() == null) {
            throw new IllegalArgumentException("questionId must not be null");
        }

        BankQuestion question = bankQuestionRepository.findById(request.getQuestionId())
                .orElseThrow(() -> new EntityNotFoundException("Question not found"));

        if (question.getSubject() == null
                || !question.getSubject().getSubjectId().equals(subject.getSubjectId())) {
            throw new IllegalArgumentException("Câu hỏi không thuộc môn học mà giảng viên đang phụ trách");
        }

        String status = now.isBefore(request.getStartAt())
                ? ExamStatus.PREPARE.name()
                : ExamStatus.OPEN.name();

        String passcode = generatePasscode(6);

        Exam exam = Exam.builder()
                .title(request.getTitle().trim())
                .startAt(request.getStartAt())
                .endAt(request.getEndAt())
                .teacher(teacher)
                .createdAt(now)
                .type(type.name())
                .status(status)
                .passcode(passcode)
                .bankQuestion(question)
                .subject(subject)
                .classSchool(classSchool)
                .build();
        Exam saved = examRepository.save(exam);

        return CreateExamResponse.builder()
                .examId(saved.getExamId())
                .message("Create exam successfully")
                .build();
    }

    private String generatePasscode(int length) {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder sb = new StringBuilder(length);

        for (int i = 0; i < length; i++) {
            sb.append(chars.charAt(RANDOM.nextInt(chars.length())));
        }

        return sb.toString();
    }

    @Transactional(readOnly = true)
    public TeacherProfileResponse getTeacherProfile() {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();

        TeacherProfileResponse profile = teacherRepository.TeacherProfile(currentTeacherId);
        if (profile == null) {
            throw new EntityNotFoundException("Teacher profile not found");
        }
        return profile;
    }

    @Transactional(readOnly = true)
    public List<HistoryCreateExamResponse> getHistoryCreateExam() {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();
        return examRepository.findExamCreateByTeacherCode(currentTeacherId);
    }

    @Transactional
    public UpdateStatusExamResponse UpdateStatusExam(UUID examId, UpdateStatusExamRequest request) {
        Optional<Exam> optionalExam = examRepository.findById(examId);
        if (optionalExam.isEmpty()) {
            throw new EntityNotFoundException("ExamId not found");
        }

        if (request.getStatus() == null) {
            throw new IllegalArgumentException("Status must not be null");
        }

        String statusStr = request.getStatus().trim().toUpperCase();
        if (statusStr.equals(ExamStatus.OPEN.name())
                || statusStr.equals(ExamStatus.PREPARE.name())
                || statusStr.equals(ExamStatus.CLOSED.name())) {
            Exam exam = optionalExam.get();
            exam.setStatus(statusStr);

            examRepository.save(exam);
        } else {
            throw new IllegalArgumentException("Status not valid");
        }

        return UpdateStatusExamResponse.builder()
                .examId(examId)
                .message("Exam status updated successfully")
                .build();
    }

    @Transactional(readOnly = true)
    public List<ReceiveExamOfStudentResponse> getStudentSubmissions(UUID examId) {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();

        Exam exam = examRepository.findById(examId)
                .orElseThrow(() -> new EntityNotFoundException("Exam not found"));

        if (!exam.getTeacher().getTeacherId().equals(currentTeacherId)) {
            throw new AccessDeniedException("You do not have permission to view submissions for this exam");
        }

        if (exam.getEndAt() != null && LocalDateTime.now().isBefore(exam.getEndAt())) {
            throw new IllegalStateException("Cannot view submissions before the exam has ended");
        }

        UUID classId = exam.getClassSchool().getClassId();
        return historyRepository.findStudentSubmissions(examId, classId);
    }

    @Transactional
    public GradeSubmissionResponse gradeSubmission(UUID historyId, GradeSubmissionRequest request) {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();

        Teacher teacher = teacherRepository.findById(currentTeacherId)
                .orElseThrow(() -> new EntityNotFoundException("Teacher not found"));

        History history = historyRepository.findById(historyId)
                .orElseThrow(() -> new EntityNotFoundException("Submission not found"));

        Exam exam = history.getExam();
        if (!exam.getTeacher().getTeacherId().equals(currentTeacherId)) {
            throw new AccessDeniedException("You do not have permission to grade this submission");
        }

        if (exam.getEndAt() != null && LocalDateTime.now().isBefore(exam.getEndAt())) {
            throw new IllegalStateException("Cannot grade submission before the exam has ended");
        }

        if (!SubmissionStatus.SUBMITTED.name().equals(history.getStatusSubmission())) {
            throw new IllegalStateException("Cannot grade a submission that has not been submitted yet");
        }

        boolean isRegrading = GradingStatus.GRADED.name().equals(history.getStatusGrading());
        LocalDateTime now = LocalDateTime.now();

        if (isRegrading && history.getGradeAt() != null && now.isAfter(history.getGradeAt().plusDays(1))) {
            throw new IllegalStateException("Cannot edit score and feedback after 24 hours since initial grading");
        }

        history.setScore(request.getScore());
        history.setFeedback(request.getFeedback().trim());
        history.setStatusGrading(GradingStatus.GRADED.name());
        if (history.getGradeAt() == null) {
            history.setGradeAt(now);
        }
        history.setTeacher(teacher);

        historyRepository.save(history);

        return GradeSubmissionResponse.builder()
                .historyId(history.getHistoryId())
                .score(history.getScore())
                .feedback(history.getFeedback())
                .statusGrading(history.getStatusGrading())
                .gradeAt(history.getGradeAt())
                .gradedByLecturer(teacher.getUser().getFullName())
                .message(isRegrading
                        ? "Cập nhật điểm và nhận xét bài kiểm tra thành công."
                        : "Chấm điểm bài kiểm tra thành công.")
                .build();
    }

    @Transactional(readOnly = true)
    public List<HistoryGradedExamResponse> getHistoryGradedExam(UUID examId) {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();
        return historyRepository.findExamGradedByTeacher(currentTeacherId, examId);
    }

    @Transactional(readOnly = true)
    public DetailAnswerOfStudentResponse getSubmissionAIReport(UUID historyId) {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();

        History history = historyRepository.findById(historyId)
                .orElseThrow(() -> new EntityNotFoundException("Submission not found"));

        if (!history.getExam().getTeacher().getTeacherId().equals(currentTeacherId)) {
            throw new AccessDeniedException("You do not have permission to view this submission's AI report");
        }

        List<DetailAnswerOfStudentResponse> results = studentAnswerRepository.TeacherViewAnswerOfStudent(historyId);
        if (results == null || results.isEmpty()) {
            throw new EntityNotFoundException("Student answer not found for this submission");
        }

        return results.get(0);
    }

}