package com.nguyenquanghai.aicheck.dto.response.admin;

import java.time.LocalDateTime;
import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminBankQuestionResponse {
    private UUID questionId;
    private String content;
    private UUID subjectId;
    private String subjectCode;
    private String subjectName;
    private LocalDateTime createdAt;
}
