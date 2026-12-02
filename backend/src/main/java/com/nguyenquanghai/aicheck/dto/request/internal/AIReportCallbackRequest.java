package com.nguyenquanghai.aicheck.dto.request.internal;

import com.fasterxml.jackson.databind.JsonNode;
import com.nguyenquanghai.aicheck.common.enums.AIRiskFlag;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AIReportCallbackRequest {

    @NotNull(message = "stylometry is required")
    @Valid
    private StylometryPayload stylometry;

    @NotBlank(message = "perplexity is required")
    private String perplexity;

    @NotBlank(message = "burstiness is required")
    private String burstiness;

    @NotNull(message = "statusFlag is required (SAFE, SUSPECTED, or FLAGGED)")
    private AIRiskFlag statusFlag;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class StylometryPayload {
        @NotNull(message = "vocabulary is required")
        private JsonNode vocabulary;

        @NotNull(message = "grammar is required")
        private JsonNode grammar;

        @NotNull(message = "mistake is required")
        private JsonNode mistake;

        @NotNull(message = "express is required")
        private JsonNode express;
    }
}
