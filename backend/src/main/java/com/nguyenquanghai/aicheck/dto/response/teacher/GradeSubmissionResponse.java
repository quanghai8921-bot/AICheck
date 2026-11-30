package com.nguyenquanghai.aicheck.dto.response.teacher;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GradeSubmissionResponse {
    private UUID historyId;
    private BigDecimal score;
    private String feedback;
    private String statusGrading;
    private LocalDateTime gradeAt;
    private String gradedByLecturer;
    private String message;
}
