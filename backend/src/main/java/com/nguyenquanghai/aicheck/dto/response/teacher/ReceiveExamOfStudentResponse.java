package com.nguyenquanghai.aicheck.dto.response.teacher;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ReceiveExamOfStudentResponse {
    private UUID historyId;
    private UUID studentId;
    private String studentCode;
    private String fullName;

    private String statusJoin;
    private LocalDateTime joinAt;

    private String statusSubmission;
    private LocalDateTime submissionAt;

    private String statusGrading;
    private BigDecimal score;
    private LocalDateTime gradeAt;

    private UUID reportId;
    private String statusFlag;

}
