package com.nguyenquanghai.aicheck.services;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nguyenquanghai.aicheck.dto.request.internal.AIReportCallbackRequest;
import com.nguyenquanghai.aicheck.dto.response.internal.AIReportCallbackResponse;
import com.nguyenquanghai.aicheck.entity.ReportAI;
import com.nguyenquanghai.aicheck.entity.StudentAnswer;
import com.nguyenquanghai.aicheck.entity.Stylometry;
import com.nguyenquanghai.aicheck.repository.ReportAIRepository;
import com.nguyenquanghai.aicheck.repository.StudentAnswerRepository;
import com.nguyenquanghai.aicheck.repository.StylometryRepository;

import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Service
@RequiredArgsConstructor
@Slf4j
public class InternalAIService {

    private final StudentAnswerRepository studentAnswerRepository;
    private final StylometryRepository stylometryRepository;
    private final ReportAIRepository reportAIRepository;
    private final ObjectMapper objectMapper;

    @Transactional
    public AIReportCallbackResponse saveAIReport(UUID answerId, AIReportCallbackRequest request) {
        StudentAnswer answer = studentAnswerRepository.findById(answerId)
                .orElseThrow(() -> new EntityNotFoundException("StudentAnswer not found with id: " + answerId));

        AIReportCallbackRequest.StylometryPayload payload = request.getStylometry();
        String vocabularyJson = toJsonString(payload.getVocabulary());
        String grammarJson = toJsonString(payload.getGrammar());
        String mistakeJson = toJsonString(payload.getMistake());
        String expressJson = toJsonString(payload.getExpress());

        ReportAI reportAI = answer.getReportAI();
        Stylometry stylometry;

        if (reportAI != null && reportAI.getStylometry() != null) {
            // Idempotent update if message is redelivered
            stylometry = reportAI.getStylometry();
            stylometry.setVocabulary(vocabularyJson);
            stylometry.setGrammar(grammarJson);
            stylometry.setMistake(mistakeJson);
            stylometry.setExpress(expressJson);
            stylometry = stylometryRepository.save(stylometry);

            reportAI.setPerplexity(request.getPerplexity());
            reportAI.setBurstiness(request.getBurstiness());
            reportAI.setStatusFlag(request.getStatusFlag().name());
            reportAI = reportAIRepository.save(reportAI);

            log.info("Updated existing AI report {} for answerId {}", reportAI.getReportId(), answerId);
        } else {
            stylometry = Stylometry.builder()
                    .vocabulary(vocabularyJson)
                    .grammar(grammarJson)
                    .mistake(mistakeJson)
                    .express(expressJson)
                    .build();
            stylometry = stylometryRepository.save(stylometry);

            reportAI = ReportAI.builder()
                    .stylometry(stylometry)
                    .perplexity(request.getPerplexity())
                    .burstiness(request.getBurstiness())
                    .statusFlag(request.getStatusFlag().name())
                    .build();
            reportAI = reportAIRepository.save(reportAI);

            answer.setReportAI(reportAI);
            studentAnswerRepository.save(answer);

            log.info("Saved new AI report {} and stylometry {} for answerId {}",
                    reportAI.getReportId(), stylometry.getStylometryId(), answerId);
        }

        return AIReportCallbackResponse.builder()
                .answerId(answer.getAnswerId())
                .reportId(reportAI.getReportId())
                .stylometryId(stylometry.getStylometryId())
                .statusFlag(reportAI.getStatusFlag())
                .message("AI report saved successfully")
                .build();
    }

    private String toJsonString(JsonNode node) {
        try {
            return objectMapper.writeValueAsString(node);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Invalid JSON value for stylometry field", e);
        }
    }
}
