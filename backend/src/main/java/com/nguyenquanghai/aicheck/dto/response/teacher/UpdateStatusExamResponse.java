package com.nguyenquanghai.aicheck.dto.response.teacher;

import java.util.UUID;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder 
public class UpdateStatusExamResponse {
    private UUID examId;
    private String message;
}
