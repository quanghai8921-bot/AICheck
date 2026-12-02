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
import com.nguyenquanghai.aicheck.dto.response.admin.ImportStudentResponse;
import com.nguyenquanghai.aicheck.entity.Major;
import com.nguyenquanghai.aicheck.entity.Role;
import com.nguyenquanghai.aicheck.entity.Student;
import com.nguyenquanghai.aicheck.entity.User;
import com.nguyenquanghai.aicheck.repository.ClassSchoolRepository;
import com.nguyenquanghai.aicheck.repository.MajorRepository;
import com.nguyenquanghai.aicheck.repository.RoleRepository;
import com.nguyenquanghai.aicheck.repository.StudentRepository;
import com.nguyenquanghai.aicheck.repository.UserRepository;
import com.nguyenquanghai.aicheck.security.service.KeycloakAuthService;

@ExtendWith(MockitoExtension.class)
class StudentImportServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private StudentRepository studentRepository;
    @Mock private MajorRepository majorRepository;
    @Mock private ClassSchoolRepository classSchoolRepository;
    @Mock private RoleRepository roleRepository;
    @Mock private KeycloakAuthService keycloakAuthService;
    @Mock private TransactionTemplate transactionTemplate;
    @Mock private EntityManager entityManager;

    @InjectMocks
    private StudentImportService importService;

    private UUID majorId;
    private Major major;
    private Role studentRole;

    @BeforeEach
    void setUp() {
        majorId = UUID.randomUUID();
        major = Major.builder().majorId(majorId).majorCode("AI").majorName("Artificial Intelligence").build();
        studentRole = Role.builder().roleId(UUID.randomUUID()).roleName(RoleConstant.STUDENT).build();
    }

    @Test
    void buildInitialPassword_removesVietnameseAccentsAndSpacesLowercase() {
        assertEquals("nguyenquanghai", StudentImportService.buildInitialPassword("Nguyễn Quang Hải"));
        assertEquals("daohongthu", StudentImportService.buildInitialPassword("Đào Hồng Thư"));
        assertEquals("lethingocanh", StudentImportService.buildInitialPassword("  Lê   Thị Ngọc   Ánh  "));
    }

    @Test
    void importStudents_happyPath_createsKeycloakFirstAndPersistsWithKeycloakUuid() throws Exception {
        MockMultipartFile file = createExcelFile(Collections.singletonList(
                new String[]{
                        "Nguyễn Quang Hải", "15/10/2004", "0825496591", "quanghai8@gmail.com",
                        "MALE", "012345678901", "Quy Nhơn, Gia Lai", "", "", "",
                        "AI190054", majorId.toString(), "1", "2026", "2030", "null"
                }
        ));

        UUID kcUuid = UUID.randomUUID();
        RoleRepresentation kcRole = new RoleRepresentation();
        kcRole.setName(RoleConstant.STUDENT);

        when(majorRepository.findAllById(anyCollection())).thenReturn(List.of(major));
        when(userRepository.findExistingEmails(anyCollection())).thenReturn(List.of());
        when(userRepository.findExistingIdentificationCards(anyCollection())).thenReturn(List.of());
        when(studentRepository.findExistingStudentCodes(anyCollection())).thenReturn(List.of());
        when(keycloakAuthService.userExistsByEmailOrUsername("quanghai8@gmail.com")).thenReturn(false);
        when(roleRepository.findByRoleNameIgnoreCase(RoleConstant.STUDENT)).thenReturn(Optional.of(studentRole));
        when(keycloakAuthService.getRealmRole(RoleConstant.STUDENT)).thenReturn(kcRole);
        when(keycloakAuthService.createStudentUser("quanghai8@gmail.com", "Nguyễn Quang Hải", "nguyenquanghai", kcRole))
                .thenReturn(kcUuid.toString());
        doAnswer(inv -> {
            Consumer<TransactionStatus> cb = inv.getArgument(0);
            cb.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        ImportStudentResponse res = importService.importStudents(file, false);

        assertEquals(1, res.getTotalRows());
        assertEquals(1, res.getSuccessCount());
        assertEquals(0, res.getFailedCount());
        assertEquals(1, res.getImportedStudents().size());
        assertEquals(kcUuid, res.getImportedStudents().get(0).getStudentId());

        ArgumentCaptor<Object> persistCaptor = ArgumentCaptor.forClass(Object.class);
        verify(entityManager, times(2)).persist(persistCaptor.capture());

        User savedUser = (User) persistCaptor.getAllValues().get(0);
        Student savedStudent = (Student) persistCaptor.getAllValues().get(1);
        assertEquals(kcUuid, savedUser.getUserId());
        assertNull(savedStudent.getClassSchool());
        assertEquals(savedUser, savedStudent.getUser());
    }

    @Test
    void importStudents_dryRun_doesNotCreateKeycloakOrSaveDb() throws Exception {
        MockMultipartFile file = createExcelFile(Collections.singletonList(
                new String[]{
                        "Đào Anh Vũ", "10/09/2004", "0223233331", "daoanhvu@gmail.com",
                        "MALE", "098726533123", "Quy Nhơn, Gia Lai", "", "", "",
                        "SE190020", majorId.toString(), "3", "2025", "2029", "null"
                }
        ));

        when(majorRepository.findAllById(anyCollection())).thenReturn(List.of(major));
        when(userRepository.findExistingEmails(anyCollection())).thenReturn(List.of());
        when(userRepository.findExistingIdentificationCards(anyCollection())).thenReturn(List.of());
        when(studentRepository.findExistingStudentCodes(anyCollection())).thenReturn(List.of());
        when(keycloakAuthService.userExistsByEmailOrUsername("daoanhvu@gmail.com")).thenReturn(false);

        ImportStudentResponse res = importService.importStudents(file, true);

        assertTrue(res.isDryRun());
        assertEquals(1, res.getSuccessCount());
        assertEquals(0, res.getFailedCount());
        assertTrue(res.getImportedStudents().isEmpty());
        verify(keycloakAuthService, never()).createStudentUser(any(), any(), any(), any());
        verify(transactionTemplate, never()).executeWithoutResult(any());
    }

    @Test
    void importStudents_dbFailure_rollsBackCreatedKeycloakUsers() throws Exception {
        MockMultipartFile file = createExcelFile(Collections.singletonList(
                new String[]{
                        "Nguyễn Quang Hải", "15/10/2004", "0825496591", "quanghai8@gmail.com",
                        "MALE", "012345678901", "Quy Nhơn, Gia Lai", "", "", "",
                        "AI190054", majorId.toString(), "1", "2026", "2030", "null"
                }
        ));

        UUID kcUuid = UUID.randomUUID();
        RoleRepresentation kcRole = new RoleRepresentation();
        kcRole.setName(RoleConstant.STUDENT);

        when(majorRepository.findAllById(anyCollection())).thenReturn(List.of(major));
        when(userRepository.findExistingEmails(anyCollection())).thenReturn(List.of());
        when(userRepository.findExistingIdentificationCards(anyCollection())).thenReturn(List.of());
        when(studentRepository.findExistingStudentCodes(anyCollection())).thenReturn(List.of());
        when(keycloakAuthService.userExistsByEmailOrUsername("quanghai8@gmail.com")).thenReturn(false);
        when(roleRepository.findByRoleNameIgnoreCase(RoleConstant.STUDENT)).thenReturn(Optional.of(studentRole));
        when(keycloakAuthService.getRealmRole(RoleConstant.STUDENT)).thenReturn(kcRole);
        when(keycloakAuthService.createStudentUser(any(), any(), any(), any())).thenReturn(kcUuid.toString());
        doThrow(new RuntimeException("DB constraint error"))
                .when(transactionTemplate).executeWithoutResult(any());

        assertThrows(RuntimeException.class, () -> importService.importStudents(file, false));
        verify(keycloakAuthService).deleteUserQuietly(kcUuid.toString());
    }

    private MockMultipartFile createExcelFile(List<String[]> rows) throws Exception {
        String[] headers = {
                "fullName", "dateOfBirth", "phoneNumber", "email", "sex",
                "identificationCard", "address", "status", "createdAt", "roleId",
                "studentCode", "majorId", "semester", "startYear", "endYear", "classId"
        };
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Students");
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
                    "students.xlsx",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    out.toByteArray()
            );
        }
    }
}
