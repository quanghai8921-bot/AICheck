package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportedStudentItem {
    private UUID studentId;
    private String studentCode;
    private String fullName;
    private String email;
}
