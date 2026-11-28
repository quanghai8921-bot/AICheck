package com.nguyenquanghai.aicheck.dto.request.teacher;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateExamRequest {

    @NotBlank(message = "Tiêu đề bài kiểm tra không được để trống")
    private String title;

    @NotNull(message = "Thời gian bắt đầu không được để trống")
    private LocalDateTime startAt;

    @NotNull(message = "Thời gian kết thúc không được để trống")
    private LocalDateTime endAt;

    @NotBlank(message = "Hình thức bài kiểm tra không được để trống")
    private String type;

    @NotNull(message = "Câu hỏi không được để trống")
    private UUID questionId;

    @NotNull(message = "Lớp học không được để trống")
    private UUID classId;

}