package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.List;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportStudentResponse {
    private String fileName;
    private boolean dryRun;
    private int totalRows;
    private int successCount;
    private int failedCount;
    private List<ImportRowError> errors;
    private List<ImportedStudentItem> importedStudents;
}
