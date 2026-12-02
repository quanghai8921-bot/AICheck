package com.nguyenquanghai.aicheck.controller;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.nguyenquanghai.aicheck.dto.request.internal.AIReportCallbackRequest;
import com.nguyenquanghai.aicheck.dto.response.internal.AIReportCallbackResponse;
import com.nguyenquanghai.aicheck.services.InternalAIService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@RestController
@RequestMapping("/api/v1/internal")
@RequiredArgsConstructor
@Slf4j
public class InternalAIController {

    private final InternalAIService internalAIService;

    @Value("${internal.api.key:aicheck-internal-secret-key}")
    private String expectedApiKey;

    @PostMapping("/submissions/{answerId}/ai-report")
    public ResponseEntity<?> receiveAIReport(
            @PathVariable UUID answerId,
            @RequestHeader(value = "X-Internal-Api-Key", required = false) String apiKey,
            @Valid @RequestBody AIReportCallbackRequest request) {

        if (apiKey == null || !apiKey.equals(expectedApiKey)) {
            log.warn("Unauthorized internal AI callback attempt for answerId: {}", answerId);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body("Invalid or missing X-Internal-Api-Key");
        }

        AIReportCallbackResponse response = internalAIService.saveAIReport(answerId, request);
        return ResponseEntity.ok(response);
    }
}
