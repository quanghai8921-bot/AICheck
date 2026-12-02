package com.nguyenquanghai.aicheck.services;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.io.ByteArrayOutputStream;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;

import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.keycloak.representations.idm.RoleRepresentation;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import jakarta.persistence.EntityManager;

import com.nguyenquanghai.aicheck.common.enums.RoleConstant;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportTeacherResponse;
import com.nguyenquanghai.aicheck.entity.Role;
import com.nguyenquanghai.aicheck.entity.Subject;
import com.nguyenquanghai.aicheck.entity.Teacher;
import com.nguyenquanghai.aicheck.entity.User;
import com.nguyenquanghai.aicheck.repository.RoleRepository;
import com.nguyenquanghai.aicheck.repository.SubjectRepository;
import com.nguyenquanghai.aicheck.repository.TeacherRepository;
import com.nguyenquanghai.aicheck.repository.UserRepository;
import com.nguyenquanghai.aicheck.security.service.KeycloakAuthService;

@ExtendWith(MockitoExtension.class)
class TeacherImportServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private TeacherRepository teacherRepository;
    @Mock private SubjectRepository subjectRepository;
    @Mock private RoleRepository roleRepository;
    @Mock private KeycloakAuthService keycloakAuthService;
    @Mock private TransactionTemplate transactionTemplate;
    @Mock private EntityManager entityManager;

    @InjectMocks
    private TeacherImportService importService;

    private UUID subjectId;
    private Subject subject;
    private Role teacherRole;

    @BeforeEach
    void setUp() {
        subjectId = UUID.randomUUID();
        subject = Subject.builder().subjectId(subjectId).subjectCode("IS100").subjectName("Information Systems").build();
        teacherRole = Role.builder().roleId(UUID.randomUUID()).roleName(RoleConstant.TEACHER).build();
    }

    @Test
    void importTeachers_happyPath_createsKeycloakTeacherAndPersistsWithNullEndYear() throws Exception {
        MockMultipartFile file = createExcelFile(Collections.singletonList(
                new String[]{
                        "Nguyễn Quang Minh", "15/10/1988", "0825496441", "quangminh@gmail.com",
                        "MALE", "012345622111", "Quy Nhơn, Gia Lai", "", "", "",
                        "IS100", subjectId.toString(), "12", "2023", "null"
                }
        ));

        UUID kcUuid = UUID.randomUUID();
        RoleRepresentation kcRole = new RoleRepresentation();
        kcRole.setName(RoleConstant.TEACHER);

        when(subjectRepository.findAllById(anyCollection())).thenReturn(List.of(subject));
        when(userRepository.findExistingEmails(anyCollection())).thenReturn(List.of());
        when(userRepository.findExistingIdentificationCards(anyCollection())).thenReturn(List.of());
        when(teacherRepository.findExistingTeacherCodes(anyCollection())).thenReturn(List.of());
        when(keycloakAuthService.userExistsByEmailOrUsername("quangminh@gmail.com")).thenReturn(false);
        when(roleRepository.findByRoleNameIgnoreCase(RoleConstant.TEACHER)).thenReturn(Optional.of(teacherRole));
        when(keycloakAuthService.getRealmRole(RoleConstant.TEACHER)).thenReturn(kcRole);
        when(keycloakAuthService.createUser("quangminh@gmail.com", "Nguyễn Quang Minh", "nguyenquangminh", kcRole))
                .thenReturn(kcUuid.toString());
        doAnswer(inv -> {
            Consumer<TransactionStatus> cb = inv.getArgument(0);
            cb.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        ImportTeacherResponse res = importService.importTeachers(file, false);

        assertEquals(1, res.getTotalRows());
        assertEquals(1, res.getSuccessCount());
        assertEquals(0, res.getFailedCount());
        assertEquals(1, res.getImportedTeachers().size());
        assertEquals(kcUuid, res.getImportedTeachers().get(0).getTeacherId());

        ArgumentCaptor<Object> persistCaptor = ArgumentCaptor.forClass(Object.class);
        verify(entityManager, times(2)).persist(persistCaptor.capture());

        User savedUser = (User) persistCaptor.getAllValues().get(0);
        Teacher savedTeacher = (Teacher) persistCaptor.getAllValues().get(1);
        assertEquals(kcUuid, savedUser.getUserId());
        assertNull(savedTeacher.getEndAt());
        assertEquals(12, savedTeacher.getExperience());
        assertEquals(2023, savedTeacher.getStartAt());
        assertEquals(savedUser, savedTeacher.getUser());
    }

    @Test
    void importTeachers_dryRun_doesNotCreateKeycloakOrSaveDb() throws Exception {
        MockMultipartFile file = createExcelFile(Collections.singletonList(
                new String[]{
                        "Trương Anh Tuấn", "11/11/1990", "0989898221", "truonganh@gmail.com",
                        "MALE", "099999984123", "Tây Sơn, Gia Lai", "", "", "",
                        "AI202", subjectId.toString(), "7", "2022", "null"
                }
        ));

        when(subjectRepository.findAllById(anyCollection())).thenReturn(List.of(subject));
        when(userRepository.findExistingEmails(anyCollection())).thenReturn(List.of());
        when(userRepository.findExistingIdentificationCards(anyCollection())).thenReturn(List.of());
        when(teacherRepository.findExistingTeacherCodes(anyCollection())).thenReturn(List.of());
        when(keycloakAuthService.userExistsByEmailOrUsername("truonganh@gmail.com")).thenReturn(false);

        ImportTeacherResponse res = importService.importTeachers(file, true);

        assertTrue(res.isDryRun());
        assertEquals(1, res.getSuccessCount());
        assertEquals(0, res.getFailedCount());
        assertTrue(res.getImportedTeachers().isEmpty());
        verify(keycloakAuthService, never()).createUser(any(), any(), any(), any());
        verify(transactionTemplate, never()).executeWithoutResult(any());
    }

    @Test
    void importTeachers_dbFailure_rollsBackCreatedKeycloakUsers() throws Exception {
        MockMultipartFile file = createExcelFile(Collections.singletonList(
                new String[]{
                        "Nguyễn Quang Minh", "15/10/1988", "0825496441", "quangminh@gmail.com",
                        "MALE", "012345622111", "Quy Nhơn, Gia Lai", "", "", "",
                        "IS100", subjectId.toString(), "12", "2023", "null"
                }
        ));

        UUID kcUuid = UUID.randomUUID();
        RoleRepresentation kcRole = new RoleRepresentation();
        kcRole.setName(RoleConstant.TEACHER);

        when(subjectRepository.findAllById(anyCollection())).thenReturn(List.of(subject));
        when(userRepository.findExistingEmails(anyCollection())).thenReturn(List.of());
        when(userRepository.findExistingIdentificationCards(anyCollection())).thenReturn(List.of());
        when(teacherRepository.findExistingTeacherCodes(anyCollection())).thenReturn(List.of());
        when(keycloakAuthService.userExistsByEmailOrUsername("quangminh@gmail.com")).thenReturn(false);
        when(roleRepository.findByRoleNameIgnoreCase(RoleConstant.TEACHER)).thenReturn(Optional.of(teacherRole));
        when(keycloakAuthService.getRealmRole(RoleConstant.TEACHER)).thenReturn(kcRole);
        when(keycloakAuthService.createUser(any(), any(), any(), any())).thenReturn(kcUuid.toString());
        doThrow(new RuntimeException("DB constraint error"))
                .when(transactionTemplate).executeWithoutResult(any());

        assertThrows(RuntimeException.class, () -> importService.importTeachers(file, false));
        verify(keycloakAuthService).deleteUserQuietly(kcUuid.toString());
    }

    private MockMultipartFile createExcelFile(List<String[]> rows) throws Exception {
        String[] headers = {
                "fullName", "dateOfBirth", "phoneNumber", "email", "sex",
                "identificationCard", "address", "status", "createdAt", "roleId",
                "teacherCode", "subjectId", "experience", "startYear", "endYear"
        };
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Teachers");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                headerRow.createCell(i).setCellValue(headers[i]);
            }
            for (int r = 0; r < rows.size(); r++) {
                Row row = sheet.createRow(r + 1);
                String[] vals = rows.get(r);
                for (int c = 0; c < vals.length; c++) {
                    row.createCell(c).setCellValue(vals[c]);
                }
            }
            wb.write(out);
            return new MockMultipartFile(
                    "file",
                    "teachers.xlsx",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    out.toByteArray()
            );
        }
    }
}
