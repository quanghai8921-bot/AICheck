package com.nguyenquanghai.aicheck.dto.response.teacher;

import java.time.LocalDateTime;
import java.util.UUID;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HistoryCreateExamResponse {
    private UUID examId;
    private String title;
    private LocalDateTime startAt;
    private LocalDateTime endAt;
    private UUID createdBy;
    private LocalDateTime createdAt;
    private String type;
    private String status;
    private String passcode;
    private UUID questionId;
    private String content;
    private String subjectCode;
}