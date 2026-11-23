package com.nguyenquanghai.aicheck.dto.response.teacher;

import lombok.*;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateExamResponse {
    private UUID examId;
    private String message;
}