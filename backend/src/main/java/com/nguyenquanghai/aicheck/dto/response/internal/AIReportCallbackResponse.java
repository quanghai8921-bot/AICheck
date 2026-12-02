package com.nguyenquanghai.aicheck.dto.response.internal;

import java.util.UUID;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AIReportCallbackResponse {
    private UUID answerId;
    private UUID reportId;
    private UUID stylometryId;
    private String statusFlag;
    private String message;
}
