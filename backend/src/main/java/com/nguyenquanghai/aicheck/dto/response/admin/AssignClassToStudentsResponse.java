package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.List;
import java.util.UUID;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AssignClassToStudentsResponse {
    private UUID classId;
    private String classCode;
    private int updatedCount;
    private List<UUID> studentIds;
}
