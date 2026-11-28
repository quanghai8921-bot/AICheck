package com.nguyenquanghai.aicheck.services;

import java.io.IOException;
import java.io.InputStream;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.keycloak.representations.idm.RoleRepresentation;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import com.nguyenquanghai.aicheck.common.enums.RoleConstant;
import com.nguyenquanghai.aicheck.common.enums.UserStatus;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportRowError;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportStudentResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportedStudentItem;
import com.nguyenquanghai.aicheck.entity.ClassSchool;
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

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class StudentImportService {

    private static final int MAX_ROWS = 500;
    private static final int BATCH_SIZE = 50;
    private static final Pattern PHONE_PATTERN = Pattern.compile("^\\d{10}$");
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");
    private static final Pattern CCCD_PATTERN = Pattern.compile("^(\\d{9}|\\d{12})$");
    private static final DateTimeFormatter DATE_DMY = DateTimeFormatter.ofPattern("d/M/yyyy");
    private static final DateTimeFormatter DATE_ISO = DateTimeFormatter.ISO_LOCAL_DATE;

    private static final List<String> REQUIRED_HEADERS = List.of(
            "fullName",
            "dateOfBirth",
            "phoneNumber",
            "email",
            "sex",
            "identificationCard",
            "address",
            "studentCode",
            "majorId",
            "semester",
            "startYear",
            "endYear"
    );

    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final MajorRepository majorRepository;
    private final ClassSchoolRepository classSchoolRepository;
    private final RoleRepository roleRepository;
    private final KeycloakAuthService keycloakAuthService;
    private final TransactionTemplate transactionTemplate;

    @PersistenceContext
    private EntityManager entityManager;

    public ImportStudentResponse importStudents(MultipartFile file, boolean dryRun) {
        validateFileBasics(file);
        String fileName = file.getOriginalFilename();

        List<ParsedStudentRow> parsedRows = new ArrayList<>();
        List<ImportRowError> errors = new ArrayList<>();
        Set<Integer> failedRowNumbers = new HashSet<>();

        // Phase 1: Parse Excel & validate all rows (no writes to Keycloak or DB)
        try (InputStream is = file.getInputStream(); Workbook workbook = new XSSFWorkbook(is)) {
            if (workbook.getNumberOfSheets() == 0) {
                throw new IllegalArgumentException("File Excel không có sheet nào.");
            }
            Sheet sheet = workbook.getSheetAt(0);
            Row headerRow = sheet.getRow(0);
            if (headerRow == null) {
                throw new IllegalArgumentException("File Excel thiếu dòng tiêu đề (dòng 1).");
            }

            Map<String, Integer> headerIndex = parseHeaderRow(headerRow);
            validateRequiredHeaders(headerIndex);

            DataFormatter formatter = new DataFormatter(Locale.US);
            int lastRowNum = sheet.getLastRowNum();

            for (int r = 1; r <= lastRowNum; r++) {
                Row row = sheet.getRow(r);
                if (isRowEmpty(row, formatter)) {
                    continue;
                }
                if (parsedRows.size() >= MAX_ROWS) {
                    throw new IllegalArgumentException("Số lượng dòng vượt quá giới hạn cho phép (" + MAX_ROWS + " dòng/lần).");
                }
                ParsedStudentRow parsed = parseAndValidateRowFormat(row, headerIndex, formatter, errors, failedRowNumbers);
                parsedRows.add(parsed);
            }
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (IOException e) {
            throw new IllegalArgumentException("Không thể đọc file Excel. Vui lòng kiểm tra đúng định dạng .xlsx.");
        } catch (Exception e) {
            log.error("Unexpected error reading Excel file [{}]: {}", fileName, e.getMessage(), e);
            throw new IllegalArgumentException("File Excel bị lỗi hoặc không đúng định dạng .xlsx.");
        }

        if (parsedRows.isEmpty()) {
            throw new IllegalArgumentException("File Excel không có dòng dữ liệu nào.");
        }

        // Cross-row (in-file), DB, and Keycloak uniqueness / foreign-key checks
        Map<UUID, Major> majorMap = new HashMap<>();
        Map<UUID, ClassSchool> classMap = new HashMap<>();
        validateReferencesAndDuplicates(parsedRows, errors, failedRowNumbers, majorMap, classMap);

        int totalRows = parsedRows.size();
        int failedCount = failedRowNumbers.size();
        int successCount = totalRows - failedCount;

        if (!errors.isEmpty()) {
            return ImportStudentResponse.builder()
                    .fileName(fileName)
                    .dryRun(dryRun)
                    .totalRows(totalRows)
                    .successCount(successCount)
                    .failedCount(failedCount)
                    .errors(errors)
                    .importedStudents(Collections.emptyList())
                    .build();
        }

        if (dryRun) {
            return ImportStudentResponse.builder()
                    .fileName(fileName)
                    .dryRun(true)
                    .totalRows(totalRows)
                    .successCount(totalRows)
                    .failedCount(0)
                    .errors(Collections.emptyList())
                    .importedStudents(Collections.emptyList())
                    .build();
        }

        // Phase 2 & 3: Create Keycloak users first -> get generated UUIDs -> persist to DB -> rollback Keycloak on failure
        Role studentDbRole = roleRepository.findByRoleNameIgnoreCase(RoleConstant.STUDENT)
                .orElseThrow(() -> new IllegalStateException("Không tìm thấy role STUDENT trong cơ sở dữ liệu."));

        RoleRepresentation studentKeycloakRole;
        try {
            studentKeycloakRole = keycloakAuthService.getRealmRole(RoleConstant.STUDENT);
        } catch (Exception e) {
            log.error("Cannot fetch Realm Role [{}] from Keycloak: {}", RoleConstant.STUDENT, e.getMessage(), e);
            throw new IllegalStateException("Không tìm thấy Realm Role STUDENT trên Keycloak hoặc không kết nối được Keycloak.");
        }

        List<String> createdKeycloakIds = new ArrayList<>(parsedRows.size());
        List<User> usersToSave = new ArrayList<>(parsedRows.size());
        List<Student> studentsToSave = new ArrayList<>(parsedRows.size());
        List<ImportedStudentItem> importedItems = new ArrayList<>(parsedRows.size());
        LocalDateTime importTime = LocalDateTime.now();

        try {
            for (ParsedStudentRow row : parsedRows) {
                String initialPassword = buildInitialPassword(row.fullName);
                String keycloakId = keycloakAuthService.createStudentUser(
                        row.email,
                        row.fullName,
                        initialPassword,
                        studentKeycloakRole
                );
                createdKeycloakIds.add(keycloakId);

                UUID userUuid = UUID.fromString(keycloakId);
                User user = User.builder()
                        .userId(userUuid)
                        .fullName(row.fullName)
                        .dateOfBirth(row.dateOfBirth.atStartOfDay())
                        .phoneNumber(row.phoneNumber)
                        .email(row.email)
                        .sex(row.sex)
                        .identificationCard(row.identificationCard)
                        .address(row.address)
                        .status(UserStatus.ACTIVE.name())
                        .createdAt(importTime)
                        .role(studentDbRole)
                        .build();

                Student student = Student.builder()
                        .user(user)
                        .studentCode(row.studentCode)
                        .major(majorMap.get(row.majorId))
                        .semester(row.semester)
                        .startAt(row.startYear)
                        .endAt(row.endYear)
                        .classSchool(row.classId != null ? classMap.get(row.classId) : null)
                        .build();

                usersToSave.add(user);
                studentsToSave.add(student);
                importedItems.add(ImportedStudentItem.builder()
                        .studentId(userUuid)
                        .studentCode(row.studentCode)
                        .fullName(row.fullName)
                        .email(row.email)
                        .build());
            }

            // Phase 3: Commit all Users + Students in a single isolated DB transaction
            transactionTemplate.executeWithoutResult(status -> {
                for (int i = 0; i < usersToSave.size(); i++) {
                    entityManager.persist(usersToSave.get(i));
                    entityManager.persist(studentsToSave.get(i));
                    if ((i + 1) % BATCH_SIZE == 0) {
                        entityManager.flush();
                        entityManager.clear();
                    }
                }
                entityManager.flush();
            });
        } catch (Exception ex) {
            // Phase 4: Compensating rollback on Keycloak so no orphan accounts remain
            log.error("Import failed after creating {} Keycloak account(s). Starting Keycloak rollback. Cause: {}",
                    createdKeycloakIds.size(), ex.getMessage(), ex);
            for (String kcId : createdKeycloakIds) {
                keycloakAuthService.deleteUserQuietly(kcId);
            }
            throw new RuntimeException("Import thất bại và đã hoàn tác toàn bộ tài khoản đã tạo trên Keycloak: " + ex.getMessage(), ex);
        }

        return ImportStudentResponse.builder()
                .fileName(fileName)
                .dryRun(false)
                .totalRows(totalRows)
                .successCount(totalRows)
                .failedCount(0)
                .errors(Collections.emptyList())
                .importedStudents(importedItems)
                .build();
    }

    /**
     * Converts fullName to initial password: Vietnamese accents removed, spaces stripped, lowercase.
     * Example: "Nguyễn Quang Hải" -> "nguyenquanghai", "Đào Hồng" -> "daohong".
     */
    static String buildInitialPassword(String fullName) {
        String normalized = Normalizer.normalize(fullName.trim(), Normalizer.Form.NFD);
        String withoutAccents = normalized
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replace('đ', 'd')
                .replace('Đ', 'd');
        return withoutAccents.replaceAll("\\s+", "").toLowerCase(Locale.ROOT);
    }

    private void validateFileBasics(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("File upload không được để trống.");
        }
        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || !originalFilename.toLowerCase(Locale.ROOT).endsWith(".xlsx")) {
            throw new IllegalArgumentException("Chỉ chấp nhận file Excel định dạng .xlsx.");
        }
    }

    private Map<String, Integer> parseHeaderRow(Row headerRow) {
        Map<String, Integer> map = new HashMap<>();
        DataFormatter formatter = new DataFormatter(Locale.US);
        short lastCellNum = headerRow.getLastCellNum();
        for (int c = 0; c < lastCellNum; c++) {
            Cell cell = headerRow.getCell(c);
            if (cell == null) {
                continue;
            }
            String header = formatter.formatCellValue(cell).trim();
            if (!header.isEmpty()) {
                map.put(header.toLowerCase(Locale.ROOT), c);
            }
        }
        return map;
    }

    private void validateRequiredHeaders(Map<String, Integer> headerIndex) {
        List<String> missing = new ArrayList<>();
        for (String req : REQUIRED_HEADERS) {
            if (!headerIndex.containsKey(req.toLowerCase(Locale.ROOT))) {
                missing.add(req);
            }
        }
        if (!missing.isEmpty()) {
            throw new IllegalArgumentException("Thiếu cột header bắt buộc trong file Excel: " + String.join(", ", missing));
        }
    }

    private boolean isRowEmpty(Row row, DataFormatter formatter) {
        if (row == null) {
            return true;
        }
        short lastCell = row.getLastCellNum();
        for (int c = 0; c < lastCell; c++) {
            Cell cell = row.getCell(c);
            if (cell != null && cell.getCellType() != CellType.BLANK) {
                String val = formatter.formatCellValue(cell).trim();
                if (!val.isEmpty()) {
                    return false;
                }
            }
        }
        return true;
    }

    private ParsedStudentRow parseAndValidateRowFormat(
            Row row,
            Map<String, Integer> headerIndex,
            DataFormatter formatter,
            List<ImportRowError> errors,
            Set<Integer> failedRows) {

        int rowNumber = row.getRowNum() + 1;
        ParsedStudentRow parsed = new ParsedStudentRow();
        parsed.rowNumber = rowNumber;

        String studentCode = getCellString(row, headerIndex, "studentCode", formatter);
        parsed.studentCode = studentCode;

        // fullName
        String fullName = getCellString(row, headerIndex, "fullName", formatter);
        if (fullName.isEmpty()) {
            addError(errors, failedRows, rowNumber, studentCode, "fullName", fullName, "Họ tên không được để trống");
        } else if (buildInitialPassword(fullName).isEmpty()) {
            addError(errors, failedRows, rowNumber, studentCode, "fullName", fullName, "Họ tên không hợp lệ để tạo mật khẩu ban đầu");
        } else {
            parsed.fullName = fullName;
        }

        // dateOfBirth
        Cell dobCell = getCell(row, headerIndex, "dateOfBirth");
        String dobRaw = dobCell != null ? formatter.formatCellValue(dobCell).trim() : "";
        LocalDate dob = parseDateCell(dobCell, dobRaw);
        if (dob == null) {
            addError(errors, failedRows, rowNumber, studentCode, "dateOfBirth", dobRaw, "Ngày sinh không hợp lệ (định dạng dd/MM/yyyy hoặc ô kiểu Date)");
        } else if (dob.isAfter(LocalDate.now())) {
            addError(errors, failedRows, rowNumber, studentCode, "dateOfBirth", dobRaw, "Ngày sinh không được lớn hơn ngày hiện tại");
        } else {
            parsed.dateOfBirth = dob;
        }

        // phoneNumber
        String phone = getCellString(row, headerIndex, "phoneNumber", formatter);
        if (!PHONE_PATTERN.matcher(phone).matches()) {
            addError(errors, failedRows, rowNumber, studentCode, "phoneNumber", phone, "Số điện thoại phải gồm đúng 10 chữ số");
        } else {
            parsed.phoneNumber = phone;
        }

        // email
        String email = getCellString(row, headerIndex, "email", formatter);
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            addError(errors, failedRows, rowNumber, studentCode, "email", email, "Email không đúng định dạng");
        } else {
            parsed.email = email;
        }

        // sex
        String sex = getCellString(row, headerIndex, "sex", formatter).toUpperCase(Locale.ROOT);
        if (!"MALE".equals(sex) && !"FEMALE".equals(sex)) {
            addError(errors, failedRows, rowNumber, studentCode, "sex", sex, "Giới tính phải là MALE hoặc FEMALE");
        } else {
            parsed.sex = sex;
        }

        // identificationCard
        String cccd = getCellString(row, headerIndex, "identificationCard", formatter);
        if (!CCCD_PATTERN.matcher(cccd).matches()) {
            addError(errors, failedRows, rowNumber, studentCode, "identificationCard", cccd, "CCCD/CMND phải gồm 9 hoặc 12 chữ số");
        } else {
            parsed.identificationCard = cccd;
        }

        // address
        String address = getCellString(row, headerIndex, "address", formatter);
        if (address.isEmpty()) {
            addError(errors, failedRows, rowNumber, studentCode, "address", address, "Địa chỉ không được để trống");
        } else {
            parsed.address = address;
        }

        // studentCode
        if (studentCode.isEmpty()) {
            addError(errors, failedRows, rowNumber, studentCode, "studentCode", studentCode, "Mã sinh viên không được để trống");
        } else if (studentCode.length() > 10) {
            addError(errors, failedRows, rowNumber, studentCode, "studentCode", studentCode, "Mã sinh viên tối đa 10 ký tự");
        }

        // majorId
        String majorRaw = getCellString(row, headerIndex, "majorId", formatter);
        try {
            parsed.majorId = UUID.fromString(majorRaw);
        } catch (Exception e) {
            addError(errors, failedRows, rowNumber, studentCode, "majorId", majorRaw, "majorId phải là UUID hợp lệ");
        }

        // semester
        String semesterRaw = getCellString(row, headerIndex, "semester", formatter);
        try {
            int sem = Integer.parseInt(semesterRaw);
            if (sem < 1 || sem > Short.MAX_VALUE) {
                addError(errors, failedRows, rowNumber, studentCode, "semester", semesterRaw, "Học kỳ phải là số nguyên >= 1");
            } else {
                parsed.semester = (short) sem;
            }
        } catch (NumberFormatException e) {
            addError(errors, failedRows, rowNumber, studentCode, "semester", semesterRaw, "Học kỳ phải là số nguyên >= 1");
        }

        // startYear & endYear
        String startYearRaw = getCellString(row, headerIndex, "startYear", formatter);
        String endYearRaw = getCellString(row, headerIndex, "endYear", formatter);
        Integer startYear = parseFourDigitYear(startYearRaw);
        Integer endYear = parseFourDigitYear(endYearRaw);

        if (startYear == null) {
            addError(errors, failedRows, rowNumber, studentCode, "startYear", startYearRaw, "Năm bắt đầu phải là số nguyên 4 chữ số");
        } else {
            parsed.startYear = startYear;
        }

        if (endYear == null) {
            addError(errors, failedRows, rowNumber, studentCode, "endYear", endYearRaw, "Năm kết thúc phải là số nguyên 4 chữ số");
        } else {
            parsed.endYear = endYear;
        }

        if (startYear != null && endYear != null && endYear <= startYear) {
            addError(errors, failedRows, rowNumber, studentCode, "endYear", endYearRaw, "Năm kết thúc phải lớn hơn năm bắt đầu");
        }

        // classId (optional, accepts blank or "null")
        if (headerIndex.containsKey("classid")) {
            String classRaw = getCellString(row, headerIndex, "classId", formatter);
            if (!classRaw.isEmpty() && !"null".equalsIgnoreCase(classRaw)) {
                try {
                    parsed.classId = UUID.fromString(classRaw);
                } catch (Exception e) {
                    addError(errors, failedRows, rowNumber, studentCode, "classId", classRaw, "classId phải là UUID hợp lệ hoặc để trống/null");
                }
            }
        }

        return parsed;
    }

    private void validateReferencesAndDuplicates(
            List<ParsedStudentRow> rows,
            List<ImportRowError> errors,
            Set<Integer> failedRows,
            Map<UUID, Major> majorMap,
            Map<UUID, ClassSchool> classMap) {

        Set<UUID> majorIds = new HashSet<>();
        Set<UUID> classIds = new HashSet<>();
        Set<String> emailsToCheck = new HashSet<>();
        Set<String> cardsToCheck = new HashSet<>();
        Set<String> codesToCheck = new HashSet<>();

        Map<String, Integer> seenEmails = new HashMap<>();
        Map<String, Integer> seenCards = new HashMap<>();
        Map<String, Integer> seenCodes = new HashMap<>();

        for (ParsedStudentRow row : rows) {
            if (row.majorId != null) {
                majorIds.add(row.majorId);
            }
            if (row.classId != null) {
                classIds.add(row.classId);
            }
            if (row.email != null) {
                String lowerEmail = row.email.toLowerCase(Locale.ROOT);
                Integer prevRow = seenEmails.putIfAbsent(lowerEmail, row.rowNumber);
                if (prevRow != null) {
                    addError(errors, failedRows, row.rowNumber, row.studentCode, "email", row.email,
                            "Email bị trùng trong file (đã xuất hiện ở dòng " + prevRow + ")");
                } else {
                    emailsToCheck.add(lowerEmail);
                }
            }
            if (row.identificationCard != null) {
                Integer prevRow = seenCards.putIfAbsent(row.identificationCard, row.rowNumber);
                if (prevRow != null) {
                    addError(errors, failedRows, row.rowNumber, row.studentCode, "identificationCard", row.identificationCard,
                            "CCCD bị trùng trong file (đã xuất hiện ở dòng " + prevRow + ")");
                } else {
                    cardsToCheck.add(row.identificationCard);
                }
            }
            if (row.studentCode != null && !row.studentCode.isEmpty() && row.studentCode.length() <= 10) {
                Integer prevRow = seenCodes.putIfAbsent(row.studentCode, row.rowNumber);
                if (prevRow != null) {
                    addError(errors, failedRows, row.rowNumber, row.studentCode, "studentCode", row.studentCode,
                            "Mã sinh viên bị trùng trong file (đã xuất hiện ở dòng " + prevRow + ")");
                } else {
                    codesToCheck.add(row.studentCode);
                }
            }
        }

        // Batch load Majors & Classes
        if (!majorIds.isEmpty()) {
            majorMap.putAll(majorRepository.findAllById(majorIds).stream()
                    .collect(Collectors.toMap(Major::getMajorId, Function.identity())));
        }
        if (!classIds.isEmpty()) {
            classMap.putAll(classSchoolRepository.findAllById(classIds).stream()
                    .collect(Collectors.toMap(ClassSchool::getClassId, Function.identity())));
        }

        // Batch check DB duplicates
        Set<String> existingEmails = emailsToCheck.isEmpty()
                ? Collections.emptySet()
                : new HashSet<>(userRepository.findExistingEmails(emailsToCheck));
        Set<String> existingCards = cardsToCheck.isEmpty()
                ? Collections.emptySet()
                : new HashSet<>(userRepository.findExistingIdentificationCards(cardsToCheck));
        Set<String> existingCodes = codesToCheck.isEmpty()
                ? Collections.emptySet()
                : new HashSet<>(studentRepository.findExistingStudentCodes(codesToCheck));

        Set<String> checkedKeycloakEmails = new HashSet<>();

        for (ParsedStudentRow row : rows) {
            if (row.majorId != null && !majorMap.containsKey(row.majorId)) {
                addError(errors, failedRows, row.rowNumber, row.studentCode, "majorId", row.majorId.toString(),
                        "Không tìm thấy ngành học (Major) với ID này");
            }
            if (row.classId != null && !classMap.containsKey(row.classId)) {
                addError(errors, failedRows, row.rowNumber, row.studentCode, "classId", row.classId.toString(),
                        "Không tìm thấy lớp học (ClassSchool) với ID này");
            }
            if (row.email != null) {
                String lowerEmail = row.email.toLowerCase(Locale.ROOT);
                if (existingEmails.contains(lowerEmail)) {
                    addError(errors, failedRows, row.rowNumber, row.studentCode, "email", row.email,
                            "Email đã tồn tại trong hệ thống");
                } else if (checkedKeycloakEmails.add(lowerEmail)) {
                    try {
                        if (keycloakAuthService.userExistsByEmailOrUsername(row.email)) {
                            addError(errors, failedRows, row.rowNumber, row.studentCode, "email", row.email,
                                    "Email đã tồn tại trên Keycloak");
                        }
                    } catch (Exception e) {
                        log.error("Failed to check Keycloak existence for [{}]: {}", row.email, e.getMessage(), e);
                        throw new IllegalStateException("Không thể kết nối Keycloak để kiểm tra tài khoản.");
                    }
                }
            }
            if (row.identificationCard != null && existingCards.contains(row.identificationCard)) {
                addError(errors, failedRows, row.rowNumber, row.studentCode, "identificationCard", row.identificationCard,
                        "CCCD đã tồn tại trong hệ thống");
            }
            if (row.studentCode != null && existingCodes.contains(row.studentCode)) {
                addError(errors, failedRows, row.rowNumber, row.studentCode, "studentCode", row.studentCode,
                        "Mã sinh viên đã tồn tại trong hệ thống");
            }
        }
    }

    private Cell getCell(Row row, Map<String, Integer> headerIndex, String headerName) {
        Integer colIdx = headerIndex.get(headerName.toLowerCase(Locale.ROOT));
        return colIdx != null ? row.getCell(colIdx) : null;
    }

    private String getCellString(Row row, Map<String, Integer> headerIndex, String headerName, DataFormatter formatter) {
        Cell cell = getCell(row, headerIndex, headerName);
        if (cell == null) {
            return "";
        }
        return formatter.formatCellValue(cell).trim();
    }

    private LocalDate parseDateCell(Cell cell, String rawValue) {
        if (cell == null) {
            return null;
        }
        if (cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
            return cell.getLocalDateTimeCellValue().toLocalDate();
        }
        if (rawValue.isEmpty()) {
            return null;
        }
        try {
            return LocalDate.parse(rawValue, DATE_DMY);
        } catch (DateTimeParseException ignored) {
            try {
                return LocalDate.parse(rawValue, DATE_ISO);
            } catch (DateTimeParseException ignoredAgain) {
                return null;
            }
        }
    }

    private Integer parseFourDigitYear(String raw) {
        if (raw == null || !raw.matches("^\\d{4}$")) {
            return null;
        }
        return Integer.parseInt(raw);
    }

    private void addError(
            List<ImportRowError> errors,
            Set<Integer> failedRows,
            int rowNumber,
            String studentCode,
            String field,
            String value,
            String message) {
        failedRows.add(rowNumber);
        errors.add(ImportRowError.builder()
                .rowNumber(rowNumber)
                .studentCode(studentCode)
                .field(field)
                .value(value)
                .message(message)
                .build());
    }

    private static class ParsedStudentRow {
        int rowNumber;
        String fullName;
        LocalDate dateOfBirth;
        String phoneNumber;
        String email;
        String sex;
        String identificationCard;
        String address;
        String studentCode;
        UUID majorId;
        Short semester;
        Integer startYear;
        Integer endYear;
        UUID classId;
    }
}
