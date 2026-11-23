package com.nguyenquanghai.aicheck.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.nguyenquanghai.aicheck.dto.request.teacher.CreateExamRequest;
import com.nguyenquanghai.aicheck.dto.response.teacher.ListBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.CreateExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.HistoryCreateExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.TeacherProfileResponse;
import com.nguyenquanghai.aicheck.services.TeacherService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/teacher")
@RequiredArgsConstructor
public class TeacherController {

    private final TeacherService teacherService;

    @GetMapping("/bank-question")
    @PreAuthorize("hasRole('TEACHER')")
    public ResponseEntity<List<ListBankQuestionResponse>> getListQuestion() {
        List<ListBankQuestionResponse> listQuestion = teacherService.getListBankQuestion();
        return ResponseEntity.ok(listQuestion);
    }

    @PostMapping("/create-exam")
    @PreAuthorize("hasRole('TEACHER')")
    public ResponseEntity<CreateExamResponse> createExam(
            @Valid @RequestBody CreateExamRequest request) {
        CreateExamResponse create = teacherService.createExam(request);
        return ResponseEntity.ok(create);
    }

    @GetMapping("/profile-teacher")
    @PreAuthorize("hasRole('TEACHER')")
    public ResponseEntity<TeacherProfileResponse> getTeacherProfile() {
        TeacherProfileResponse profile = teacherService.getTeacherProfile();
        return ResponseEntity.ok(profile);
    }
}
