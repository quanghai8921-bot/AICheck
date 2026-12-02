package com.nguyenquanghai.aicheck.dto.request.admin;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AssignClassesToTeacherRequest {

    @NotNull(message = "Danh sách lớp học không được để trống")
    private List<UUID> classIds;
}
