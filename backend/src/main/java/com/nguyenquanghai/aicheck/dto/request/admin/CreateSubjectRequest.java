package com.nguyenquanghai.aicheck.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateSubjectRequest {

    @NotBlank(message = "Mã môn học không được để trống")
    @Size(max = 10, message = "Mã môn học không được vượt quá 10 ký tự")
    private String subjectCode;

    @NotBlank(message = "Tên môn học không được để trống")
    private String subjectName;
}
