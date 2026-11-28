package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminSubjectResponse {
    private UUID subjectId;
    private String subjectCode;
    private String subjectName;
}
