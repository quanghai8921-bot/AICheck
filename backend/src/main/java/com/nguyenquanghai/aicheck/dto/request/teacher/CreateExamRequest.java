package com.nguyenquanghai.aicheck.dto.request.teacher;

import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateExamRequest {

    private String title;
    private LocalDateTime startAt;
    private LocalDateTime endAt;
    private String type;
    private UUID questionId;
    private UUID subjectId;
    private UUID classId;

}