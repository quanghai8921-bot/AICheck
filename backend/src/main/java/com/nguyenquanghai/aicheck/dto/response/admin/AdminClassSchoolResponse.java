package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminClassSchoolResponse {
    private UUID classId;
    private String classCode;
}
