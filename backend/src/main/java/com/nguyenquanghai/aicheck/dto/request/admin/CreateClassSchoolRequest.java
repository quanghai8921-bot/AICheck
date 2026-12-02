package com.nguyenquanghai.aicheck.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateClassSchoolRequest {

    @NotBlank(message = "Mã lớp học không được để trống")
    @Size(max = 10, message = "Mã lớp học không được vượt quá 10 ký tự")
    private String classCode;
}
