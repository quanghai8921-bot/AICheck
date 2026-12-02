package com.nguyenquanghai.aicheck.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateMajorRequest {

    @NotBlank(message = "Mã ngành học không được để trống")
    @Size(max = 10, message = "Mã ngành học không được vượt quá 10 ký tự")
    private String majorCode;

    @NotBlank(message = "Tên ngành học không được để trống")
    private String majorName;
}
