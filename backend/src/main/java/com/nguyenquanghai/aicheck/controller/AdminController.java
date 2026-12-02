package com.nguyenquanghai.aicheck.controller;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.nguyenquanghai.aicheck.common.utils.SecurityUtils;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignClassToStudentsRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignClassesToTeacherRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignSubjectsToMajorRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateBankQuestionRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateClassSchoolRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateMajorRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateSubjectRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.UpdateBankQuestionRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.UpdateUserStatusRequest;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminClassSchoolResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminMajorResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminStudentResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminSubjectResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignClassToStudentsResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignClassesToTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignSubjectsToMajorResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportStudentResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.SimplePageResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.UpdateUserStatusResponse;
import com.nguyenquanghai.aicheck.services.AdminService;
import com.nguyenquanghai.aicheck.services.StudentImportService;
import com.nguyenquanghai.aicheck.services.TeacherImportService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;
    private final StudentImportService studentImportService;
    private final TeacherImportService teacherImportService;

    @GetMapping("/students")
    public ResponseEntity<SimplePageResponse<AdminStudentResponse>> getStudents(
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(adminService.getStudents(page, size));
    }

    @GetMapping("/teachers")
    public ResponseEntity<SimplePageResponse<AdminTeacherResponse>> getTeachers(
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(adminService.getTeachers(page, size));
    }

    @GetMapping("/classes")
    public ResponseEntity<List<AdminClassSchoolResponse>> getAllClasses() {
        return ResponseEntity.ok(adminService.getAllClasses());
    }

    @PostMapping("/classes")
    public ResponseEntity<AdminClassSchoolResponse> createClass(
            @Valid @RequestBody CreateClassSchoolRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createClass(request));
    }

    @GetMapping("/majors")
    public ResponseEntity<List<AdminMajorResponse>> getAllMajors() {
        return ResponseEntity.ok(adminService.getAllMajors());
    }

    @PostMapping("/majors")
    public ResponseEntity<AdminMajorResponse> createMajor(
            @Valid @RequestBody CreateMajorRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createMajor(request));
    }

    @GetMapping("/majors/{majorId}/students")
    public ResponseEntity<SimplePageResponse<AdminStudentResponse>> getStudentsByMajor(
            @PathVariable UUID majorId,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(adminService.getStudentsByMajor(majorId, page, size));
    }

    @GetMapping("/majors/{majorId}/subjects")
    public ResponseEntity<List<AdminSubjectResponse>> getSubjectsByMajor(
            @PathVariable UUID majorId) {
        return ResponseEntity.ok(adminService.getSubjectsByMajor(majorId));
    }

    @PutMapping("/majors/{majorId}/subjects")
    public ResponseEntity<AssignSubjectsToMajorResponse> assignSubjectsToMajor(
            @PathVariable UUID majorId,
            @Valid @RequestBody AssignSubjectsToMajorRequest request) {
        return ResponseEntity.ok(adminService.assignSubjectsToMajor(majorId, request));
    }

    @GetMapping("/subjects")
    public ResponseEntity<List<AdminSubjectResponse>> getAllSubjects() {
        return ResponseEntity.ok(adminService.getAllSubjects());
    }

    @PostMapping("/subjects")
    public ResponseEntity<AdminSubjectResponse> createSubject(
            @Valid @RequestBody CreateSubjectRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createSubject(request));
    }

    @GetMapping("/subjects/{subjectId}/questions")
    public ResponseEntity<SimplePageResponse<AdminBankQuestionResponse>> getBankQuestionsBySubject(
            @PathVariable UUID subjectId,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "10") int size) {
        return ResponseEntity.ok(adminService.getBankQuestionsBySubject(subjectId, page, size));
    }

    @PostMapping("/subjects/{subjectId}/questions")
    public ResponseEntity<AdminBankQuestionResponse> createBankQuestion(
            @PathVariable UUID subjectId,
            @Valid @RequestBody CreateBankQuestionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(adminService.createBankQuestion(subjectId, request));
    }

    @PatchMapping("/questions/{questionId}")
    public ResponseEntity<AdminBankQuestionResponse> updateBankQuestion(
            @PathVariable UUID questionId,
            @Valid @RequestBody UpdateBankQuestionRequest request) {
        return ResponseEntity.ok(adminService.updateBankQuestion(questionId, request));
    }

    @PatchMapping("/students/assign-class")
    public ResponseEntity<AssignClassToStudentsResponse> assignClassToStudents(
            @Valid @RequestBody AssignClassToStudentsRequest request) {
        return ResponseEntity.ok(adminService.assignClassToStudents(request));
    }

    @GetMapping("/teachers/{teacherId}/classes")
    public ResponseEntity<List<AdminClassSchoolResponse>> getClassesByTeacher(
            @PathVariable UUID teacherId) {
        return ResponseEntity.ok(adminService.getClassesByTeacher(teacherId));
    }

    @PutMapping("/teachers/{teacherId}/classes")
    public ResponseEntity<AssignClassesToTeacherResponse> assignClassesToTeacher(
            @PathVariable UUID teacherId,
            @Valid @RequestBody AssignClassesToTeacherRequest request) {
        return ResponseEntity.ok(adminService.assignClassesToTeacher(teacherId, request));
    }

    @PatchMapping("/users/{userId}/status")
    public ResponseEntity<UpdateUserStatusResponse> updateUserStatus(
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateUserStatusRequest request) {
        UUID currentAdminId = SecurityUtils.getCurrentUserId();
        return ResponseEntity.ok(adminService.updateUserStatus(userId, request.getStatus(), currentAdminId));
    }

    @PostMapping(value = "/students/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportStudentResponse> importStudents(
            @RequestPart("file") MultipartFile file,
            @RequestParam(value = "dryRun", defaultValue = "false") boolean dryRun) {

        ImportStudentResponse response = studentImportService.importStudents(file, dryRun);
        if (response.getFailedCount() > 0) {
            return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(response);
        }
        return ResponseEntity.ok(response);
    }

    @PostMapping(value = "/teachers/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportTeacherResponse> importTeachers(
            @RequestPart("file") MultipartFile file,
            @RequestParam(value = "dryRun", defaultValue = "false") boolean dryRun) {

        ImportTeacherResponse response = teacherImportService.importTeachers(file, dryRun);
        if (response.getFailedCount() > 0) {
            return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(response);
        }
        return ResponseEntity.ok(response);
    }
}
