package com.nguyenquanghai.aicheck.services;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import com.nguyenquanghai.aicheck.common.enums.UserStatus;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignClassToStudentsRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.AssignClassesToTeacherRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.CreateBankQuestionRequest;
import com.nguyenquanghai.aicheck.dto.request.admin.UpdateBankQuestionRequest;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminClassSchoolResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AdminSubjectResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignClassToStudentsResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.AssignClassesToTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.SimplePageResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.UpdateUserStatusResponse;
import com.nguyenquanghai.aicheck.entity.BankQuestion;
import com.nguyenquanghai.aicheck.entity.ClassSchool;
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

@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

    @Mock private StudentRepository studentRepository;
    @Mock private TeacherRepository teacherRepository;
    @Mock private UserRepository userRepository;
    @Mock private ClassSchoolRepository classSchoolRepository;
    @Mock private MajorRepository majorRepository;
    @Mock private SubjectRepository subjectRepository;
    @Mock private BankQuestionRepository bankQuestionRepository;
    @Mock private KeycloakAuthService keycloakAuthService;
    @Mock private TransactionTemplate transactionTemplate;

    @InjectMocks
    private AdminService adminService;

    @Test
    void updateUserStatus_adminSelfLock_throwsIllegalArgumentException() {
        UUID adminId = UUID.randomUUID();

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> adminService.updateUserStatus(adminId, UserStatus.LOCKED, adminId)
        );
        assertTrue(ex.getMessage().contains("chính mình"));
        verifyNoInteractions(keycloakAuthService, userRepository);
    }

    @Test
    void updateUserStatus_lockUser_disablesKeycloakRevokesSessionsAndUpdatesDb() {
        UUID adminId = UUID.randomUUID();
        UUID targetId = UUID.randomUUID();
        User user = User.builder()
                .userId(targetId)
                .fullName("Nguyễn Quang Hải")
                .email("quanghai8@gmail.com")
                .status("ACTIVE")
                .build();

        when(userRepository.findById(targetId)).thenReturn(Optional.of(user));
        doAnswer(inv -> {
            Consumer<TransactionStatus> cb = inv.getArgument(0);
            cb.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        UpdateUserStatusResponse res = adminService.updateUserStatus(targetId, UserStatus.LOCKED, adminId);

        assertEquals("ACTIVE", res.getPreviousStatus());
        assertEquals("LOCKED", res.getStatus());
        assertFalse(res.isKeycloakEnabled());
        verify(keycloakAuthService).setUserEnabled(targetId, false, true);
        verify(userRepository).updateStatusByUserId(targetId, "LOCKED");
    }

    @Test
    void updateUserStatus_dbFailure_revertsKeycloakState() {
        UUID adminId = UUID.randomUUID();
        UUID targetId = UUID.randomUUID();
        User user = User.builder()
                .userId(targetId)
                .fullName("Nguyễn Quang Hải")
                .email("quanghai8@gmail.com")
                .status("ACTIVE")
                .build();

        when(userRepository.findById(targetId)).thenReturn(Optional.of(user));
        doThrow(new RuntimeException("DB error")).when(transactionTemplate).executeWithoutResult(any());

        assertThrows(RuntimeException.class,
                () -> adminService.updateUserStatus(targetId, UserStatus.LOCKED, adminId));

        verify(keycloakAuthService).setUserEnabled(targetId, false, true);
        verify(keycloakAuthService).setUserEnabled(targetId, true, false);
    }

    @Test
    void assignClassToStudents_updatesClassIdForAllSelectedStudents() {
        UUID classId = UUID.randomUUID();
        UUID s1 = UUID.randomUUID();
        UUID s2 = UUID.randomUUID();
        ClassSchool cls = ClassSchool.builder().classId(classId).classCode("SE1901").build();

        when(classSchoolRepository.findById(classId)).thenReturn(Optional.of(cls));
        when(studentRepository.countByStudentIdIn(anyCollection())).thenReturn(2L);
        when(studentRepository.assignClassToStudents(eq(cls), anyCollection())).thenReturn(2);

        AssignClassToStudentsResponse res = adminService.assignClassToStudents(
                new AssignClassToStudentsRequest(classId, List.of(s1, s2))
        );

        assertEquals(classId, res.getClassId());
        assertEquals("SE1901", res.getClassCode());
        assertEquals(2, res.getUpdatedCount());
        verify(studentRepository).assignClassToStudents(eq(cls), anyCollection());
    }

    @Test
    void getAllSubjects_returnsSubjectsFromRepository() {
        UUID subjectId = UUID.randomUUID();
        List<AdminSubjectResponse> expected = List.of(
                new AdminSubjectResponse(subjectId, "SWP391", "Software Development Project")
        );
        when(subjectRepository.findAllSubjectsForAdmin()).thenReturn(expected);

        List<AdminSubjectResponse> result = adminService.getAllSubjects();

        assertEquals(1, result.size());
        assertEquals("SWP391", result.get(0).getSubjectCode());
    }

    @Test
    void getBankQuestionsBySubject_whenSubjectExists_returnsPagedQuestions() {
        UUID subjectId = UUID.randomUUID();
        UUID questionId = UUID.randomUUID();
        when(subjectRepository.existsById(subjectId)).thenReturn(true);
        when(bankQuestionRepository.findBankQuestionsBySubjectIdForAdmin(subjectId, 0, 10))
                .thenReturn(List.of(new AdminBankQuestionResponse(
                        questionId, "Explain SOLID principles.", subjectId, "SWP391",
                        "Software Development Project", LocalDateTime.now())));
        when(bankQuestionRepository.countBankQuestionsBySubjectIdForAdmin(subjectId)).thenReturn(1L);

        SimplePageResponse<AdminBankQuestionResponse> page = adminService.getBankQuestionsBySubject(subjectId, 0, 10);

        assertEquals(1, page.getItems().size());
        assertEquals(1L, page.getTotalElements());
        assertEquals(1, page.getTotalPages());
    }

    @Test
    void getBankQuestionsBySubject_whenSubjectMissing_throwsEntityNotFoundException() {
        UUID subjectId = UUID.randomUUID();
        when(subjectRepository.existsById(subjectId)).thenReturn(false);

        assertThrows(EntityNotFoundException.class,
                () -> adminService.getBankQuestionsBySubject(subjectId, 0, 10));
    }

    @Test
    void createBankQuestion_success_trimsContentAndSaves() {
        UUID subjectId = UUID.randomUUID();
        UUID questionId = UUID.randomUUID();
        Subject subject = Subject.builder()
                .subjectId(subjectId)
                .subjectCode("PRJ301")
                .subjectName("Java Web Application")
                .build();

        when(subjectRepository.findById(subjectId)).thenReturn(Optional.of(subject));
        when(bankQuestionRepository.existsDuplicateContentInSubject(subjectId, "What is Servlet lifecycle?"))
                .thenReturn(false);
        when(bankQuestionRepository.save(any(BankQuestion.class))).thenAnswer(inv -> {
            BankQuestion q = inv.getArgument(0);
            q.setQuestionId(questionId);
            return q;
        });

        AdminBankQuestionResponse res = adminService.createBankQuestion(
                subjectId, new CreateBankQuestionRequest("  What is Servlet lifecycle?  "));

        assertEquals(questionId, res.getQuestionId());
        assertEquals("What is Servlet lifecycle?", res.getContent());
        assertEquals(subjectId, res.getSubjectId());
        assertEquals("PRJ301", res.getSubjectCode());
    }

    @Test
    void createBankQuestion_duplicateInSameSubject_throwsIllegalArgumentException() {
        UUID subjectId = UUID.randomUUID();
        Subject subject = Subject.builder()
                .subjectId(subjectId)
                .subjectCode("PRJ301")
                .subjectName("Java Web Application")
                .build();

        when(subjectRepository.findById(subjectId)).thenReturn(Optional.of(subject));
        when(bankQuestionRepository.existsDuplicateContentInSubject(subjectId, "What is Servlet lifecycle?"))
                .thenReturn(true);

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> adminService.createBankQuestion(subjectId, new CreateBankQuestionRequest("What is Servlet lifecycle?")));

        assertTrue(ex.getMessage().contains("tồn tại"));
        verify(bankQuestionRepository, never()).save(any());
    }

    @Test
    void updateBankQuestion_success_trimsContentAndUpdates() {
        UUID subjectId = UUID.randomUUID();
        UUID questionId = UUID.randomUUID();
        Subject subject = Subject.builder()
                .subjectId(subjectId)
                .subjectCode("PRJ301")
                .subjectName("Java Web Application")
                .build();
        BankQuestion existing = BankQuestion.builder()
                .questionId(questionId)
                .content("Old content")
                .subject(subject)
                .build();

        when(bankQuestionRepository.findById(questionId)).thenReturn(Optional.of(existing));
        when(bankQuestionRepository.save(any(BankQuestion.class))).thenAnswer(inv -> inv.getArgument(0));

        AdminBankQuestionResponse res = adminService.updateBankQuestion(
                questionId, new UpdateBankQuestionRequest("  New content  "));

        assertEquals(questionId, res.getQuestionId());
        assertEquals("New content", res.getContent());
        assertEquals(subjectId, res.getSubjectId());
        assertEquals("PRJ301", res.getSubjectCode());
    }

    @Test
    void updateBankQuestion_notFound_throwsEntityNotFoundException() {
        UUID questionId = UUID.randomUUID();
        when(bankQuestionRepository.findById(questionId)).thenReturn(Optional.empty());

        assertThrows(EntityNotFoundException.class,
                () -> adminService.updateBankQuestion(questionId, new UpdateBankQuestionRequest("Updated")));
    }

    @Test
    void getClassesByTeacher_whenTeacherExists_returnsAssignedClasses() {
        UUID teacherId = UUID.randomUUID();
        UUID classId = UUID.randomUUID();
        when(teacherRepository.existsById(teacherId)).thenReturn(true);
        when(classSchoolRepository.findClassesByTeacherIdForAdmin(teacherId))
                .thenReturn(List.of(new AdminClassSchoolResponse(classId, "SE1901")));

        List<AdminClassSchoolResponse> res = adminService.getClassesByTeacher(teacherId);

        assertEquals(1, res.size());
        assertEquals("SE1901", res.get(0).getClassCode());
    }

    @Test
    void getClassesByTeacher_whenTeacherMissing_throwsEntityNotFoundException() {
        UUID teacherId = UUID.randomUUID();
        when(teacherRepository.existsById(teacherId)).thenReturn(false);

        assertThrows(EntityNotFoundException.class, () -> adminService.getClassesByTeacher(teacherId));
    }

    @Test
    void assignClassesToTeacher_success_replacesAssignedClasses() {
        UUID teacherId = UUID.randomUUID();
        UUID c1Id = UUID.randomUUID();
        UUID c2Id = UUID.randomUUID();

        User user = User.builder().userId(teacherId).fullName("Nguyễn Quang Minh").build();
        Teacher teacher = Teacher.builder()
                .teacherId(teacherId)
                .teacherCode("IS100")
                .user(user)
                .build();
        ClassSchool c1 = ClassSchool.builder().classId(c1Id).classCode("SE1902").build();
        ClassSchool c2 = ClassSchool.builder().classId(c2Id).classCode("SE1901").build();

        when(teacherRepository.findById(teacherId)).thenReturn(Optional.of(teacher));
        when(classSchoolRepository.findAllById(any())).thenReturn(List.of(c1, c2));
        when(teacherRepository.save(any(Teacher.class))).thenAnswer(inv -> inv.getArgument(0));

        AssignClassesToTeacherResponse res = adminService.assignClassesToTeacher(
                teacherId, new AssignClassesToTeacherRequest(List.of(c1Id, c2Id)));

        assertEquals(teacherId, res.getTeacherId());
        assertEquals("IS100", res.getTeacherCode());
        assertEquals("Nguyễn Quang Minh", res.getFullName());
        assertEquals(2, res.getAssignedCount());
        assertEquals("SE1901", res.getClasses().get(0).getClassCode());
        assertEquals("SE1902", res.getClasses().get(1).getClassCode());
        verify(teacherRepository).save(teacher);
    }

    @Test
    void assignClassesToTeacher_whenAnyClassMissing_throwsEntityNotFoundException() {
        UUID teacherId = UUID.randomUUID();
        UUID c1Id = UUID.randomUUID();
        UUID missingId = UUID.randomUUID();

        Teacher teacher = Teacher.builder().teacherId(teacherId).teacherCode("IS100").build();
        ClassSchool c1 = ClassSchool.builder().classId(c1Id).classCode("SE1901").build();

        when(teacherRepository.findById(teacherId)).thenReturn(Optional.of(teacher));
        when(classSchoolRepository.findAllById(any())).thenReturn(List.of(c1));

        assertThrows(EntityNotFoundException.class,
                () -> adminService.assignClassesToTeacher(
                        teacherId, new AssignClassesToTeacherRequest(List.of(c1Id, missingId))));
        verify(teacherRepository, never()).save(any());
    }
}
