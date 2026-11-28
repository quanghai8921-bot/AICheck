package com.nguyenquanghai.aicheck.dto.request.admin;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AssignSubjectsToMajorRequest {

    @NotNull(message = "Danh sách môn học không được để trống")
    private List<UUID> subjectIds;
}
