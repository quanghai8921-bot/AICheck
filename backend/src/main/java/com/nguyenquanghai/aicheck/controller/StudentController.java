package com.nguyenquanghai.aicheck.controller;

import com.nguyenquanghai.aicheck.dto.request.student.SubmitExamRequest;
import com.nguyenquanghai.aicheck.dto.request.student.VerifyPasscodeRequest;
import com.nguyenquanghai.aicheck.dto.response.student.HistoryExamResponse;
import com.nguyenquanghai.aicheck.dto.response.student.ListExamResponse;
import com.nguyenquanghai.aicheck.dto.response.student.QuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.student.SubmitExamResponse;
import com.nguyenquanghai.aicheck.dto.response.student.VerifyPasscodeResponse;
import com.nguyenquanghai.aicheck.services.StudentService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/student")
@RequiredArgsConstructor
public class StudentController {

    private final StudentService studentService;

    /**
     * Get the student's exam list (including currently open and upcoming exam
     * sessions)
     */
    @GetMapping("/exams")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<ListExamResponse>> getExams() {
        List<ListExamResponse> exams = studentService.getActiveOrPrepareExam();
        return ResponseEntity.ok(exams);
    }

    @GetMapping("/history")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<HistoryExamResponse>> getHistory() {
        List<HistoryExamResponse> history = studentService.getHistoryExam();
        return ResponseEntity.ok(history);
    }

    @PostMapping("/exams/{examId}/join")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<VerifyPasscodeResponse> verifyPasscode(
            @PathVariable UUID examId,
            @Valid @RequestBody VerifyPasscodeRequest request) {
        VerifyPasscodeResponse response = studentService.verifyPasscode(examId, request);

        if (!response.isValid()) {
            return ResponseEntity.badRequest().body(response);
        }

        return ResponseEntity.ok(response);
    }

    // What questions were on that exam?
    @GetMapping("/exams/{examId}/questions")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<QuestionResponse> getListQuestion(
            @PathVariable UUID examId) {
        QuestionResponse listQuestion = studentService.getListQuestion(examId);
        return ResponseEntity.ok(listQuestion);
    }

    // Sinh viên nộp bài thi
    @PostMapping("/exams/{examId}/submit")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<SubmitExamResponse> submitExam(
            @PathVariable UUID examId,
            @RequestBody @Valid SubmitExamRequest request) {
        SubmitExamResponse response = studentService.submitExam(examId, request);
        return ResponseEntity.ok(response);
    }

}
