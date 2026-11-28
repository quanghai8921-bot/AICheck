package com.nguyenquanghai.aicheck.dto.request.admin;

import java.util.List;
import java.util.UUID;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AssignClassToStudentsRequest {

    @NotNull(message = "classId không được để trống")
    private UUID classId;

    @NotEmpty(message = "Danh sách sinh viên không được để trống")
    private List<UUID> studentIds;
}
