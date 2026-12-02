package com.nguyenquanghai.aicheck.dto.message;

import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.nguyenquanghai.aicheck.dto.response.student.PreviousStylometryResponse;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SubmissionEventMessage {
    private UUID answerId;
    private String content;

    @JsonProperty("isFirstSubmission")
    private boolean isFirstSubmission;

    private PreviousStylometryResponse previousStylometry;
}
