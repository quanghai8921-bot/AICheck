package com.nguyenquanghai.aicheck.dto.request.admin;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateBankQuestionRequest {

    @NotBlank(message = "Nội dung câu hỏi không được để trống")
    private String content;
}
