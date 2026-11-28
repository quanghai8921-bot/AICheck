package com.nguyenquanghai.aicheck.dto.response.admin;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportTeacherRowError {
    private int rowNumber;
    private String teacherCode;
    private String field;
    private String value;
    private String message;
}
