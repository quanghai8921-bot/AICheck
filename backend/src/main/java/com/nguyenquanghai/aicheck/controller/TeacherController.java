package com.nguyenquanghai.aicheck.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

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
import com.nguyenquanghai.aicheck.services.TeacherService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/teacher")
@RequiredArgsConstructor
@PreAuthorize("hasRole('TEACHER')")
public class TeacherController {

    private final TeacherService teacherService;

    @GetMapping("/bank-question")
    public ResponseEntity<List<ListBankQuestionResponse>> getListQuestion() {
        List<ListBankQuestionResponse> listQuestion = teacherService.getListBankQuestion();
        return ResponseEntity.ok(listQuestion);
    }

    @GetMapping("/classes")
    public ResponseEntity<List<AdminClassSchoolResponse>> getAssignedClasses() {
        return ResponseEntity.ok(teacherService.getAssignedClasses());
    }

    @PostMapping("/create-exam")
    public ResponseEntity<CreateExamResponse> createExam(
            @Valid @RequestBody CreateExamRequest request) {
        CreateExamResponse create = teacherService.createExam(request);
        return ResponseEntity.ok(create);
    }

    @GetMapping("/profile-teacher")
    public ResponseEntity<TeacherProfileResponse> getTeacherProfile() {
        TeacherProfileResponse profile = teacherService.getTeacherProfile();
        return ResponseEntity.ok(profile);
    }

    @GetMapping("/history/create-exam")
    public ResponseEntity<List<HistoryCreateExamResponse>> getHistoryCreateExam() {
        List<HistoryCreateExamResponse> history = teacherService.getHistoryCreateExam();
        return ResponseEntity.ok(history);
    }

    @PatchMapping("/history/create-exam/{examId}")
    public ResponseEntity<UpdateStatusExamResponse> updateStatusExam(
            @PathVariable UUID examId,
            @Valid @RequestBody UpdateStatusExamRequest request) {
        UpdateStatusExamResponse status = teacherService.UpdateStatusExam(examId, request);
        return ResponseEntity.ok(status);
    }

    @GetMapping("/exams/{examId}/submissions")
    public ResponseEntity<List<ReceiveExamOfStudentResponse>> getStudentSubmissions(
            @PathVariable UUID examId) {
        List<ReceiveExamOfStudentResponse> submissions = teacherService.getStudentSubmissions(examId);
        return ResponseEntity.ok(submissions);
    }

    @PostMapping("/submissions/{historyId}/grade")
    public ResponseEntity<GradeSubmissionResponse> gradeSubmission(
            @PathVariable UUID historyId,
            @Valid @RequestBody GradeSubmissionRequest request) {
        GradeSubmissionResponse response = teacherService.gradeSubmission(historyId, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/history/graded-exam")
    public ResponseEntity<List<HistoryGradedExamResponse>> getHistoryGradedExam(
            @RequestParam(required = false) UUID examId) {
        List<HistoryGradedExamResponse> history = teacherService.getHistoryGradedExam(examId);
        return ResponseEntity.ok(history);
    }

    @GetMapping("/submissions/{historyId}/ai-report")
    public ResponseEntity<DetailAnswerOfStudentResponse> getSubmissionAIReport(
            @PathVariable UUID historyId) {
        DetailAnswerOfStudentResponse detail = teacherService.getSubmissionAIReport(historyId);
        return ResponseEntity.ok(detail);
    }
}
