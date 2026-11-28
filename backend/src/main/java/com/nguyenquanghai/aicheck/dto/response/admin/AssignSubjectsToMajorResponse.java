package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.List;
import java.util.UUID;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AssignSubjectsToMajorResponse {
    private UUID majorId;
    private String majorCode;
    private String majorName;
    private int assignedCount;
    private List<AdminSubjectResponse> subjects;
}
