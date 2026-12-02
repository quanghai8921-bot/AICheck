package com.nguyenquanghai.aicheck.dto.response.admin;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportRowError {
    private int rowNumber;
    private String studentCode;
    private String field;
    private String value;
    private String message;
}
