package com.nguyenquanghai.aicheck.dto.response.teacher;

import java.util.UUID;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ListBankQuestionResponse {
    private UUID questionId;
    private String content;
    private UUID subjectId;
}