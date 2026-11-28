package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.List;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportTeacherResponse {
    private String fileName;
    private boolean dryRun;
    private int totalRows;
    private int successCount;
    private int failedCount;
    private List<ImportTeacherRowError> errors;
    private List<ImportedTeacherItem> importedTeachers;
}
