package com.nguyenquanghai.aicheck.services;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.nguyenquanghai.aicheck.common.enums.UserStatus;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignClassToStudentsRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignClassesToTeacherRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignSubjectsToMajorRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateBankQuestionRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateClassSchoolRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateMajorRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateSubjectRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.UpdateBankQuestionRequest;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminClassSchoolResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminMajorResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminStudentResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminSubjectResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignClassToStudentsResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignClassesToTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignSubjectsToMajorResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.SimplePageResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.UpdateUserStatusResponse;
import com.nguyenquanghai.aicheck.entity.BankQuestion;
import com.nguyenquanghai.aicheck.entity.ClassSchool;
import com.nguyenquanghai.aicheck.entity.Major;
import com.nguyenquanghai.aicheck.entity.Subject;
import com.nguyenquanghai.aicheck.entity.Teacher;
import com.nguyenquanghai.aicheck.entity.User;
import com.nguyenquanghai.aicheck.repository.BankQuestionRepository;
import com.nguyenquanghai.aicheck.repository.ClassSchoolRepository;
import com.nguyenquanghai.aicheck.repository.MajorRepository;
import com.nguyenquanghai.aicheck.repository.StudentRepository;
import com.nguyenquanghai.aicheck.repository.SubjectRepository;
import com.nguyenquanghai.aicheck.repository.TeacherRepository;
import com.nguyenquanghai.aicheck.repository.UserRepository;
import com.nguyenquanghai.aicheck.security.service.KeycloakAuthService;

import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private static final int DEFAULT_PAGE_SIZE = 10;
    private static final int MAX_PAGE_SIZE = 100;

    private final StudentRepository studentRepository;
    private final TeacherRepository teacherRepository;
    private final UserRepository userRepository;
    private final ClassSchoolRepository classSchoolRepository;
    private final MajorRepository majorRepository;
    private final SubjectRepository subjectRepository;
    private final BankQuestionRepository bankQuestionRepository;
    private final KeycloakAuthService keycloakAuthService;
    private final TransactionTemplate transactionTemplate;

    @Transactional(readOnly = true)
    public List<AdminClassSchoolResponse> getAllClasses() {
        return classSchoolRepository.findAllClassesForAdmin();
    }

    @Transactional
    public AdminClassSchoolResponse createClass(CreateClassSchoolRequest request) {
        String normalizedClassCode = normalizeClassCode(request.getClassCode());

        if (classSchoolRepository.existsByClassCodeIgnoreCase(normalizedClassCode)) {
            throw new IllegalArgumentException("Mã lớp học đã tồn tại: " + normalizedClassCode);
        }

        ClassSchool saved = classSchoolRepository.save(ClassSchool.builder()
                .classCode(normalizedClassCode)
                .build());

        return AdminClassSchoolResponse.builder()
                .classId(saved.getClassId())
                .classCode(saved.getClassCode())
                .build();
    }

    private String normalizeClassCode(String classCode) {
        if (classCode == null || classCode.isBlank()) {
            throw new IllegalArgumentException("Mã lớp học không được để trống.");
        }
        String normalized = classCode.trim().toUpperCase();
        if (normalized.length() > 10) {
            throw new IllegalArgumentException("Mã lớp học không được vượt quá 10 ký tự.");
        }
        return normalized;
    }

    @Transactional(readOnly = true)
    public List<AdminMajorResponse> getAllMajors() {
        return majorRepository.findAllMajorsForAdmin();
    }

    @Transactional
    public AdminMajorResponse createMajor(CreateMajorRequest request) {
        String normalizedMajorCode = normalizeCode(request.getMajorCode(), "Mã ngành học");
        String normalizedMajorName = normalizeRequiredText(request.getMajorName(), "Tên ngành học");

        if (majorRepository.existsByMajorCodeIgnoreCase(normalizedMajorCode)) {
            throw new IllegalArgumentException("Mã ngành học đã tồn tại: " + normalizedMajorCode);
        }

        Major saved = majorRepository.save(Major.builder()
                .majorCode(normalizedMajorCode)
                .majorName(normalizedMajorName)
                .build());

        return AdminMajorResponse.builder()
                .majorId(saved.getMajorId())
                .majorCode(saved.getMajorCode())
                .majorName(saved.getMajorName())
                .build();
    }

    @Transactional(readOnly = true)
    public List<AdminSubjectResponse> getAllSubjects() {
        return subjectRepository.findAllSubjectsForAdmin();
    }

    @Transactional
    public AdminSubjectResponse createSubject(CreateSubjectRequest request) {
        String normalizedSubjectCode = normalizeCode(request.getSubjectCode(), "Mã môn học");
        String normalizedSubjectName = normalizeRequiredText(request.getSubjectName(), "Tên môn học");

        if (subjectRepository.existsBySubjectCodeIgnoreCase(normalizedSubjectCode)) {
            throw new IllegalArgumentException("Mã môn học đã tồn tại: " + normalizedSubjectCode);
        }

        Subject saved = subjectRepository.save(Subject.builder()
                .subjectCode(normalizedSubjectCode)
                .subjectName(normalizedSubjectName)
                .build());

        return AdminSubjectResponse.builder()
                .subjectId(saved.getSubjectId())
                .subjectCode(saved.getSubjectCode())
                .subjectName(saved.getSubjectName())
                .build();
    }

    private String normalizeCode(String code, String fieldLabel) {
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException(fieldLabel + " không được để trống.");
        }
        String normalized = code.trim().toUpperCase(Locale.ROOT);
        if (normalized.length() > 10) {
            throw new IllegalArgumentException(fieldLabel + " không được vượt quá 10 ký tự.");
        }
        return normalized;
    }

    private String normalizeRequiredText(String value, String fieldLabel) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(fieldLabel + " không được để trống.");
        }
        return value.trim();
    }

    @Transactional(readOnly = true)
    public List<AdminSubjectResponse> getSubjectsByMajor(UUID majorId) {
        if (!majorRepository.existsById(majorId)) {
            throw new EntityNotFoundException("Không tìm thấy ngành học với ID: " + majorId);
        }
        return subjectRepository.findSubjectsByMajorIdForAdmin(majorId);
    }

    @Transactional
    public AssignSubjectsToMajorResponse assignSubjectsToMajor(
            UUID majorId, AssignSubjectsToMajorRequest request) {
        Major major = majorRepository.findById(majorId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngành học với ID: " + majorId));

        Set<UUID> distinctSubjectIds = new LinkedHashSet<>(request.getSubjectIds());
        distinctSubjectIds.remove(null);

        List<Subject> targetSubjects = new ArrayList<>();
        if (!distinctSubjectIds.isEmpty()) {
            targetSubjects = subjectRepository.findAllById(distinctSubjectIds);
            if (targetSubjects.size() != distinctSubjectIds.size()) {
                throw new EntityNotFoundException("Một hoặc nhiều môn học không tồn tại trong hệ thống.");
            }
        }

        major.getSubject().clear();
        major.getSubject().addAll(targetSubjects);
        majorRepository.save(major);

        List<AdminSubjectResponse> assignedSubjects = targetSubjects.stream()
                .sorted(Comparator.comparing(Subject::getSubjectCode))
                .map(s -> AdminSubjectResponse.builder()
                        .subjectId(s.getSubjectId())
                        .subjectCode(s.getSubjectCode())
                        .subjectName(s.getSubjectName())
                        .build())
                .toList();

        return AssignSubjectsToMajorResponse.builder()
                .majorId(major.getMajorId())
                .majorCode(major.getMajorCode())
                .majorName(major.getMajorName())
                .assignedCount(assignedSubjects.size())
                .subjects(assignedSubjects)
                .build();
    }

    @Transactional(readOnly = true)
    public SimplePageResponse<AdminBankQuestionResponse> getBankQuestionsBySubject(UUID subjectId, int page, int size) {
        if (!subjectRepository.existsById(subjectId)) {
            throw new EntityNotFoundException("Không tìm thấy môn học với ID: " + subjectId);
        }

        int safePage = Math.max(page, 0);
        int safeSize = normalizeSize(size);

        List<AdminBankQuestionResponse> items = bankQuestionRepository.findBankQuestionsBySubjectIdForAdmin(
                subjectId, safePage, safeSize);
        long totalElements = bankQuestionRepository.countBankQuestionsBySubjectIdForAdmin(subjectId);
        int totalPages = (int) Math.ceil((double) totalElements / safeSize);

        return SimplePageResponse.<AdminBankQuestionResponse>builder()
                .items(items)
                .page(safePage)
                .size(safeSize)
                .totalElements(totalElements)
                .totalPages(totalPages)
                .build();
    }

    @Transactional
    public AdminBankQuestionResponse createBankQuestion(UUID subjectId, CreateBankQuestionRequest request) {
        Subject subject = subjectRepository.findById(subjectId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy môn học với ID: " + subjectId));

        String normalizedContent = normalizeQuestionContent(request.getContent());

        if (bankQuestionRepository.existsDuplicateContentInSubject(subjectId, normalizedContent)) {
            throw new IllegalArgumentException("Câu hỏi đã tồn tại trong ngân hàng câu hỏi của môn học này.");
        }

        BankQuestion saved = bankQuestionRepository.save(BankQuestion.builder()
                .content(normalizedContent)
                .subject(subject)
                .createdAt(LocalDateTime.now())
                .build());

        return AdminBankQuestionResponse.builder()
                .questionId(saved.getQuestionId())
                .content(saved.getContent())
                .subjectId(subject.getSubjectId())
                .subjectCode(subject.getSubjectCode())
                .subjectName(subject.getSubjectName())
                .createdAt(saved.getCreatedAt())
                .build();
    }

    @Transactional
    public AdminBankQuestionResponse updateBankQuestion(UUID questionId, UpdateBankQuestionRequest request) {
        BankQuestion question = bankQuestionRepository.findById(questionId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy câu hỏi với ID: " + questionId));

        String normalizedContent = normalizeQuestionContent(request.getContent());

        Subject subject = question.getSubject();
        question.setContent(normalizedContent);
        BankQuestion saved = bankQuestionRepository.save(question);

        return AdminBankQuestionResponse.builder()
                .questionId(saved.getQuestionId())
                .content(saved.getContent())
                .subjectId(subject.getSubjectId())
                .subjectCode(subject.getSubjectCode())
                .subjectName(subject.getSubjectName())
                .createdAt(saved.getCreatedAt())
                .build();
    }

    private String normalizeQuestionContent(String content) {
        if (content == null || content.isBlank()) {
            throw new IllegalArgumentException("Nội dung câu hỏi không được để trống.");
        }
        return content.trim();
    }

    @Transactional
    public AssignClassToStudentsResponse assignClassToStudents(AssignClassToStudentsRequest request) {
        Set<UUID> distinctIds = new LinkedHashSet<>(request.getStudentIds());
        distinctIds.remove(null);
        if (distinctIds.isEmpty()) {
            throw new IllegalArgumentException("Danh sách sinh viên không hợp lệ.");
        }

        ClassSchool classSchool = classSchoolRepository.findById(request.getClassId())
                .orElseThrow(
                        () -> new EntityNotFoundException("Không tìm thấy lớp học với ID: " + request.getClassId()));

        long existingCount = studentRepository.countByStudentIdIn(distinctIds);
        if (existingCount != distinctIds.size()) {
            throw new EntityNotFoundException("Một hoặc nhiều sinh viên không tồn tại trong hệ thống.");
        }

        int updatedCount = studentRepository.assignClassToStudents(classSchool, distinctIds);

        return AssignClassToStudentsResponse.builder()
                .classId(classSchool.getClassId())
                .classCode(classSchool.getClassCode())
                .updatedCount(updatedCount)
                .studentIds(List.copyOf(distinctIds))
                .build();
    }

    @Transactional(readOnly = true)
    public List<AdminClassSchoolResponse> getClassesByTeacher(UUID teacherId) {
        if (!teacherRepository.existsById(teacherId)) {
            throw new EntityNotFoundException("Không tìm thấy giảng viên với ID: " + teacherId);
        }
        return classSchoolRepository.findClassesByTeacherIdForAdmin(teacherId);
    }

    @Transactional
    public AssignClassesToTeacherResponse assignClassesToTeacher(
            UUID teacherId, AssignClassesToTeacherRequest request) {
        Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy giảng viên với ID: " + teacherId));

        Set<UUID> distinctClassIds = new LinkedHashSet<>(request.getClassIds());
        distinctClassIds.remove(null);

        List<ClassSchool> targetClasses = new ArrayList<>();
        if (!distinctClassIds.isEmpty()) {
            targetClasses = classSchoolRepository.findAllById(distinctClassIds);
            if (targetClasses.size() != distinctClassIds.size()) {
                throw new EntityNotFoundException("Một hoặc nhiều lớp học không tồn tại trong hệ thống.");
            }
        }

        teacher.getClassSchools().clear();
        teacher.getClassSchools().addAll(targetClasses);
        teacherRepository.save(teacher);

        List<AdminClassSchoolResponse> assignedClasses = targetClasses.stream()
                .sorted(Comparator.comparing(ClassSchool::getClassCode))
                .map(c -> AdminClassSchoolResponse.builder()
                        .classId(c.getClassId())
                        .classCode(c.getClassCode())
                        .build())
                .toList();

        String fullName = null;
        if (teacher.getUser() != null) {
            fullName = teacher.getUser().getFullName();
        }

        return AssignClassesToTeacherResponse.builder()
                .teacherId(teacher.getTeacherId())
                .teacherCode(teacher.getTeacherCode())
                .fullName(fullName)
                .assignedCount(assignedClasses.size())
                .classes(assignedClasses)
                .build();
    }

    @Transactional(readOnly = true)
    public SimplePageResponse<AdminStudentResponse> getStudentsByMajor(UUID majorId, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = normalizeSize(size);

        List<AdminStudentResponse> items = studentRepository.findStudentsByMajorId(majorId, safePage, safeSize);
        long totalElements = studentRepository.countStudentsByMajorId(majorId);
        int totalPages = (int) Math.ceil((double) totalElements / safeSize);

        return SimplePageResponse.<AdminStudentResponse>builder()
                .items(items)
                .page(safePage)
                .size(safeSize)
                .totalElements(totalElements)
                .totalPages(totalPages)
                .build();
    }

    @Transactional(readOnly = true)
    public SimplePageResponse<AdminStudentResponse> getStudents(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = normalizeSize(size);

        List<AdminStudentResponse> items = studentRepository.findStudentsForAdmin(safePage, safeSize);
        long totalElements = studentRepository.countStudentsForAdmin();
        int totalPages = (int) Math.ceil((double) totalElements / safeSize);

        return SimplePageResponse.<AdminStudentResponse>builder()
                .items(items)
                .page(safePage)
                .size(safeSize)
                .totalElements(totalElements)
                .totalPages(totalPages)
                .build();
    }

    @Transactional(readOnly = true)
    public SimplePageResponse<AdminTeacherResponse> getTeachers(int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = normalizeSize(size);

        List<AdminTeacherResponse> items = teacherRepository.findTeachersForAdmin(safePage, safeSize);
        long totalElements = teacherRepository.countTeachersForAdmin();
        int totalPages = (int) Math.ceil((double) totalElements / safeSize);

        return SimplePageResponse.<AdminTeacherResponse>builder()
                .items(items)
                .page(safePage)
                .size(safeSize)
                .totalElements(totalElements)
                .totalPages(totalPages)
                .build();
    }

    public UpdateUserStatusResponse updateUserStatus(UUID targetUserId, UserStatus newStatus, UUID currentAdminId) {
        if (currentAdminId != null && currentAdminId.equals(targetUserId) && newStatus != UserStatus.ACTIVE) {
            throw new IllegalArgumentException("Admin không thể tự khóa hoặc tạm ngưng tài khoản của chính mình.");
        }

        User user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy người dùng với ID: " + targetUserId));

        String previousStatus = user.getStatus();
        boolean previousEnabled = UserStatus.ACTIVE.name().equalsIgnoreCase(previousStatus);
        boolean shouldEnable = (newStatus == UserStatus.ACTIVE);

        try {
            keycloakAuthService.setUserEnabled(targetUserId, shouldEnable, !shouldEnable);
        } catch (Exception ex) {
            log.error("Failed to update Keycloak enabled state for user [{}]: {}", targetUserId, ex.getMessage(), ex);
            throw new IllegalStateException("Không thể đồng bộ trạng thái tài khoản trên Keycloak.");
        }

        try {
            transactionTemplate
                    .executeWithoutResult(tx -> userRepository.updateStatusByUserId(targetUserId, newStatus.name()));
        } catch (Exception ex) {
            log.error("DB status update failed for user [{}], reverting Keycloak enabled={}: {}",
                    targetUserId, previousEnabled, ex.getMessage(), ex);
            try {
                keycloakAuthService.setUserEnabled(targetUserId, previousEnabled, false);
            } catch (Exception rollbackEx) {
                log.error("Failed to revert Keycloak enabled state for user [{}]: {}",
                        targetUserId, rollbackEx.getMessage(), rollbackEx);
            }
            throw new RuntimeException("Cập nhật trạng thái trong cơ sở dữ liệu thất bại và đã hoàn tác Keycloak.", ex);
        }

        return UpdateUserStatusResponse.builder()
                .userId(user.getUserId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .previousStatus(previousStatus)
                .status(newStatus.name())
                .keycloakEnabled(shouldEnable)
                .build();
    }

    private int normalizeSize(int size) {
        if (size <= 0) {
            return DEFAULT_PAGE_SIZE;
        }
        return Math.min(size, MAX_PAGE_SIZE);
    }
}
