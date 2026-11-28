package com.nguyenquanghai.aicheck.services;

import java.io.IOException;
import java.io.InputStream;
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
import com.nguyenquanghai.aicheck.dto.response.admin.ImportTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportTeacherRowError;
import com.nguyenquanghai.aicheck.dto.response.admin.ImportedTeacherItem;
import com.nguyenquanghai.aicheck.entity.Role;
import com.nguyenquanghai.aicheck.entity.Subject;
import com.nguyenquanghai.aicheck.entity.Teacher;
import com.nguyenquanghai.aicheck.entity.User;
import com.nguyenquanghai.aicheck.repository.RoleRepository;
import com.nguyenquanghai.aicheck.repository.SubjectRepository;
import com.nguyenquanghai.aicheck.repository.TeacherRepository;
import com.nguyenquanghai.aicheck.repository.UserRepository;
import com.nguyenquanghai.aicheck.security.service.KeycloakAuthService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@RequiredArgsConstructor
public class TeacherImportService {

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
            "teacherCode",
            "subjectId",
            "experience",
            "startYear"
    );

    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final SubjectRepository subjectRepository;
    private final RoleRepository roleRepository;
    private final KeycloakAuthService keycloakAuthService;
    private final TransactionTemplate transactionTemplate;

    @PersistenceContext
    private EntityManager entityManager;

    public ImportTeacherResponse importTeachers(MultipartFile file, boolean dryRun) {
        validateFileBasics(file);
        String fileName = file.getOriginalFilename();

        List<ParsedTeacherRow> parsedRows = new ArrayList<>();
        List<ImportTeacherRowError> errors = new ArrayList<>();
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
                ParsedTeacherRow parsed = parseAndValidateRowFormat(row, headerIndex, formatter, errors, failedRowNumbers);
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
        Map<UUID, Subject> subjectMap = new HashMap<>();
        validateReferencesAndDuplicates(parsedRows, errors, failedRowNumbers, subjectMap);

        int totalRows = parsedRows.size();
        int failedCount = failedRowNumbers.size();
        int successCount = totalRows - failedCount;

        if (!errors.isEmpty()) {
            return ImportTeacherResponse.builder()
                    .fileName(fileName)
                    .dryRun(dryRun)
                    .totalRows(totalRows)
                    .successCount(successCount)
                    .failedCount(failedCount)
                    .errors(errors)
                    .importedTeachers(Collections.emptyList())
                    .build();
        }

        if (dryRun) {
            return ImportTeacherResponse.builder()
                    .fileName(fileName)
                    .dryRun(true)
                    .totalRows(totalRows)
                    .successCount(totalRows)
                    .failedCount(0)
                    .errors(Collections.emptyList())
                    .importedTeachers(Collections.emptyList())
                    .build();
        }

        // Phase 2 & 3: Create Keycloak users first -> get generated UUIDs -> persist to DB -> rollback Keycloak on failure
        Role teacherDbRole = roleRepository.findByRoleNameIgnoreCase(RoleConstant.TEACHER)
                .orElseThrow(() -> new IllegalStateException("Không tìm thấy role TEACHER trong cơ sở dữ liệu."));

        RoleRepresentation teacherKeycloakRole;
        try {
            teacherKeycloakRole = keycloakAuthService.getRealmRole(RoleConstant.TEACHER);
        } catch (Exception e) {
            log.error("Cannot fetch Realm Role [{}] from Keycloak: {}", RoleConstant.TEACHER, e.getMessage(), e);
            throw new IllegalStateException("Không tìm thấy Realm Role TEACHER trên Keycloak hoặc không kết nối được Keycloak.");
        }

        List<String> createdKeycloakIds = new ArrayList<>(parsedRows.size());
        List<User> usersToSave = new ArrayList<>(parsedRows.size());
        List<Teacher> teachersToSave = new ArrayList<>(parsedRows.size());
        List<ImportedTeacherItem> importedItems = new ArrayList<>(parsedRows.size());
        LocalDateTime importTime = LocalDateTime.now();

        try {
            for (ParsedTeacherRow row : parsedRows) {
                String initialPassword = StudentImportService.buildInitialPassword(row.fullName);
                String keycloakId = keycloakAuthService.createUser(
                        row.email,
                        row.fullName,
                        initialPassword,
                        teacherKeycloakRole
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
                        .role(teacherDbRole)
                        .build();

                Teacher teacher = Teacher.builder()
                        .user(user)
                        .teacherCode(row.teacherCode)
                        .subject(subjectMap.get(row.subjectId))
                        .experience(row.experience)
                        .startAt(row.startYear)
                        .endAt(row.endYear)
                        .build();

                usersToSave.add(user);
                teachersToSave.add(teacher);
                importedItems.add(ImportedTeacherItem.builder()
                        .teacherId(userUuid)
                        .teacherCode(row.teacherCode)
                        .fullName(row.fullName)
                        .email(row.email)
                        .build());
            }

            // Phase 3: Commit all Users + Teachers in a single isolated DB transaction
            transactionTemplate.executeWithoutResult(status -> {
                for (int i = 0; i < usersToSave.size(); i++) {
                    entityManager.persist(usersToSave.get(i));
                    entityManager.persist(teachersToSave.get(i));
                    if ((i + 1) % BATCH_SIZE == 0) {
                        entityManager.flush();
                        entityManager.clear();
                    }
                }
                entityManager.flush();
            });
        } catch (Exception ex) {
            // Phase 4: Compensating rollback on Keycloak so no orphan accounts remain
            log.error("Teacher import failed after creating {} Keycloak account(s). Starting Keycloak rollback. Cause: {}",
                    createdKeycloakIds.size(), ex.getMessage(), ex);
            for (String kcId : createdKeycloakIds) {
                keycloakAuthService.deleteUserQuietly(kcId);
            }
            throw new RuntimeException("Import giảng viên thất bại và đã hoàn tác toàn bộ tài khoản đã tạo trên Keycloak: " + ex.getMessage(), ex);
        }

        return ImportTeacherResponse.builder()
                .fileName(fileName)
                .dryRun(false)
                .totalRows(totalRows)
                .successCount(totalRows)
                .failedCount(0)
                .errors(Collections.emptyList())
                .importedTeachers(importedItems)
                .build();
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

    private ParsedTeacherRow parseAndValidateRowFormat(
            Row row,
            Map<String, Integer> headerIndex,
            DataFormatter formatter,
            List<ImportTeacherRowError> errors,
            Set<Integer> failedRows) {

        int rowNumber = row.getRowNum() + 1;
        ParsedTeacherRow parsed = new ParsedTeacherRow();
        parsed.rowNumber = rowNumber;

        String teacherCode = getCellString(row, headerIndex, "teacherCode", formatter);
        parsed.teacherCode = teacherCode;

        // fullName
        String fullName = getCellString(row, headerIndex, "fullName", formatter);
        if (fullName.isEmpty()) {
            addError(errors, failedRows, rowNumber, teacherCode, "fullName", fullName, "Họ tên không được để trống");
        } else if (StudentImportService.buildInitialPassword(fullName).isEmpty()) {
            addError(errors, failedRows, rowNumber, teacherCode, "fullName", fullName, "Họ tên không hợp lệ để tạo mật khẩu ban đầu");
        } else {
            parsed.fullName = fullName;
        }

        // dateOfBirth
        Cell dobCell = getCell(row, headerIndex, "dateOfBirth");
        String dobRaw = dobCell != null ? formatter.formatCellValue(dobCell).trim() : "";
        LocalDate dob = parseDateCell(dobCell, dobRaw);
        if (dob == null) {
            addError(errors, failedRows, rowNumber, teacherCode, "dateOfBirth", dobRaw, "Ngày sinh không hợp lệ (định dạng dd/MM/yyyy hoặc ô kiểu Date)");
        } else if (dob.isAfter(LocalDate.now())) {
            addError(errors, failedRows, rowNumber, teacherCode, "dateOfBirth", dobRaw, "Ngày sinh không được lớn hơn ngày hiện tại");
        } else {
            parsed.dateOfBirth = dob;
        }

        // phoneNumber
        String phone = getCellString(row, headerIndex, "phoneNumber", formatter);
        if (!PHONE_PATTERN.matcher(phone).matches()) {
            addError(errors, failedRows, rowNumber, teacherCode, "phoneNumber", phone, "Số điện thoại phải gồm đúng 10 chữ số");
        } else {
            parsed.phoneNumber = phone;
        }

        // email
        String email = getCellString(row, headerIndex, "email", formatter);
        if (!EMAIL_PATTERN.matcher(email).matches()) {
            addError(errors, failedRows, rowNumber, teacherCode, "email", email, "Email không đúng định dạng");
        } else {
            parsed.email = email;
        }

        // sex
        String sex = getCellString(row, headerIndex, "sex", formatter).toUpperCase(Locale.ROOT);
        if (!"MALE".equals(sex) && !"FEMALE".equals(sex)) {
            addError(errors, failedRows, rowNumber, teacherCode, "sex", sex, "Giới tính phải là MALE hoặc FEMALE");
        } else {
            parsed.sex = sex;
        }

        // identificationCard
        String cccd = getCellString(row, headerIndex, "identificationCard", formatter);
        if (!CCCD_PATTERN.matcher(cccd).matches()) {
            addError(errors, failedRows, rowNumber, teacherCode, "identificationCard", cccd, "CCCD/CMND phải gồm 9 hoặc 12 chữ số");
        } else {
            parsed.identificationCard = cccd;
        }

        // address
        String address = getCellString(row, headerIndex, "address", formatter);
        if (address.isEmpty()) {
            addError(errors, failedRows, rowNumber, teacherCode, "address", address, "Địa chỉ không được để trống");
        } else {
            parsed.address = address;
        }

        // teacherCode
        if (teacherCode.isEmpty()) {
            addError(errors, failedRows, rowNumber, teacherCode, "teacherCode", teacherCode, "Mã giảng viên không được để trống");
        } else if (teacherCode.length() > 10) {
            addError(errors, failedRows, rowNumber, teacherCode, "teacherCode", teacherCode, "Mã giảng viên tối đa 10 ký tự");
        }

        // subjectId
        String subjectRaw = getCellString(row, headerIndex, "subjectId", formatter);
        try {
            parsed.subjectId = UUID.fromString(subjectRaw);
        } catch (Exception e) {
            addError(errors, failedRows, rowNumber, teacherCode, "subjectId", subjectRaw, "subjectId phải là UUID hợp lệ");
        }

        // experience
        String expRaw = getCellString(row, headerIndex, "experience", formatter);
        try {
            int exp = Integer.parseInt(expRaw);
            if (exp < 0) {
                addError(errors, failedRows, rowNumber, teacherCode, "experience", expRaw, "Số năm kinh nghiệm phải là số nguyên >= 0");
            } else {
                parsed.experience = exp;
            }
        } catch (NumberFormatException e) {
            addError(errors, failedRows, rowNumber, teacherCode, "experience", expRaw, "Số năm kinh nghiệm phải là số nguyên >= 0");
        }

        // startYear
        String startYearRaw = getCellString(row, headerIndex, "startYear", formatter);
        Integer startYear = parseFourDigitYear(startYearRaw);
        if (startYear == null) {
            addError(errors, failedRows, rowNumber, teacherCode, "startYear", startYearRaw, "Năm bắt đầu phải là số nguyên 4 chữ số");
        } else {
            parsed.startYear = startYear;
        }

        // endYear (optional, accepts blank or "null")
        if (headerIndex.containsKey("endyear")) {
            String endYearRaw = getCellString(row, headerIndex, "endYear", formatter);
            if (!endYearRaw.isEmpty() && !"null".equalsIgnoreCase(endYearRaw)) {
                Integer endYear = parseFourDigitYear(endYearRaw);
                if (endYear == null) {
                    addError(errors, failedRows, rowNumber, teacherCode, "endYear", endYearRaw, "Năm kết thúc phải là số nguyên 4 chữ số hoặc để trống/null");
                } else {
                    parsed.endYear = endYear;
                    if (startYear != null && endYear <= startYear) {
                        addError(errors, failedRows, rowNumber, teacherCode, "endYear", endYearRaw, "Năm kết thúc phải lớn hơn năm bắt đầu");
                    }
                }
            }
        }

        return parsed;
    }

    private void validateReferencesAndDuplicates(
            List<ParsedTeacherRow> rows,
            List<ImportTeacherRowError> errors,
            Set<Integer> failedRows,
            Map<UUID, Subject> subjectMap) {

        Set<UUID> subjectIds = new HashSet<>();
        Set<String> emailsToCheck = new HashSet<>();
        Set<String> cardsToCheck = new HashSet<>();
        Set<String> codesToCheck = new HashSet<>();

        Map<String, Integer> seenEmails = new HashMap<>();
        Map<String, Integer> seenCards = new HashMap<>();
        Map<String, Integer> seenCodes = new HashMap<>();

        for (ParsedTeacherRow row : rows) {
            if (row.subjectId != null) {
                subjectIds.add(row.subjectId);
            }
            if (row.email != null) {
                String lowerEmail = row.email.toLowerCase(Locale.ROOT);
                Integer prevRow = seenEmails.putIfAbsent(lowerEmail, row.rowNumber);
                if (prevRow != null) {
                    addError(errors, failedRows, row.rowNumber, row.teacherCode, "email", row.email,
                            "Email bị trùng trong file (đã xuất hiện ở dòng " + prevRow + ")");
                } else {
                    emailsToCheck.add(lowerEmail);
                }
            }
            if (row.identificationCard != null) {
                Integer prevRow = seenCards.putIfAbsent(row.identificationCard, row.rowNumber);
                if (prevRow != null) {
                    addError(errors, failedRows, row.rowNumber, row.teacherCode, "identificationCard", row.identificationCard,
                            "CCCD bị trùng trong file (đã xuất hiện ở dòng " + prevRow + ")");
                } else {
                    cardsToCheck.add(row.identificationCard);
                }
            }
            if (row.teacherCode != null && !row.teacherCode.isEmpty() && row.teacherCode.length() <= 10) {
                Integer prevRow = seenCodes.putIfAbsent(row.teacherCode, row.rowNumber);
                if (prevRow != null) {
                    addError(errors, failedRows, row.rowNumber, row.teacherCode, "teacherCode", row.teacherCode,
                            "Mã giảng viên bị trùng trong file (đã xuất hiện ở dòng " + prevRow + ")");
                } else {
                    codesToCheck.add(row.teacherCode);
                }
            }
        }

        // Batch load Subjects
        if (!subjectIds.isEmpty()) {
            subjectMap.putAll(subjectRepository.findAllById(subjectIds).stream()
                    .collect(Collectors.toMap(Subject::getSubjectId, Function.identity())));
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
                : new HashSet<>(teacherRepository.findExistingTeacherCodes(codesToCheck));

        Set<String> checkedKeycloakEmails = new HashSet<>();

        for (ParsedTeacherRow row : rows) {
            if (row.subjectId != null && !subjectMap.containsKey(row.subjectId)) {
                addError(errors, failedRows, row.rowNumber, row.teacherCode, "subjectId", row.subjectId.toString(),
                        "Không tìm thấy môn học (Subject) với ID này");
            }
            if (row.email != null) {
                String lowerEmail = row.email.toLowerCase(Locale.ROOT);
                if (existingEmails.contains(lowerEmail)) {
                    addError(errors, failedRows, row.rowNumber, row.teacherCode, "email", row.email,
                            "Email đã tồn tại trong hệ thống");
                } else if (checkedKeycloakEmails.add(lowerEmail)) {
                    try {
                        if (keycloakAuthService.userExistsByEmailOrUsername(row.email)) {
                            addError(errors, failedRows, row.rowNumber, row.teacherCode, "email", row.email,
                                    "Email đã tồn tại trên Keycloak");
                        }
                    } catch (Exception e) {
                        log.error("Failed to check Keycloak existence for [{}]: {}", row.email, e.getMessage(), e);
                        throw new IllegalStateException("Không thể kết nối Keycloak để kiểm tra tài khoản.");
                    }
                }
            }
            if (row.identificationCard != null && existingCards.contains(row.identificationCard)) {
                addError(errors, failedRows, row.rowNumber, row.teacherCode, "identificationCard", row.identificationCard,
                        "CCCD đã tồn tại trong hệ thống");
            }
            if (row.teacherCode != null && existingCodes.contains(row.teacherCode)) {
                addError(errors, failedRows, row.rowNumber, row.teacherCode, "teacherCode", row.teacherCode,
                        "Mã giảng viên đã tồn tại trong hệ thống");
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
            List<ImportTeacherRowError> errors,
            Set<Integer> failedRows,
            int rowNumber,
            String teacherCode,
            String field,
            String value,
            String message) {
        failedRows.add(rowNumber);
        errors.add(ImportTeacherRowError.builder()
                .rowNumber(rowNumber)
                .teacherCode(teacherCode)
                .field(field)
                .value(value)
                .message(message)
                .build());
    }

    private static class ParsedTeacherRow {
        int rowNumber;
        String fullName;
        LocalDate dateOfBirth;
        String phoneNumber;
        String email;
        String sex;
        String identificationCard;
        String address;
        String teacherCode;
        UUID subjectId;
        Integer experience;
        Integer startYear;
        Integer endYear;
    }
}
