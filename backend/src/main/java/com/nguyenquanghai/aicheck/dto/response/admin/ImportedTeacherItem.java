package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportedTeacherItem {
    private UUID teacherId;
    private String teacherCode;
    private String fullName;
    private String email;
}
