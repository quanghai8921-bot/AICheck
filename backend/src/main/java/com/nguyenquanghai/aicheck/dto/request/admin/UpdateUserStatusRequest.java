package com.nguyenquanghai.aicheck.dto.request.admin;

import com.nguyenquanghai.aicheck.common.enums.UserStatus;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateUserStatusRequest {
    @NotNull(message = "Trạng thái (status) không được để trống")
    private UserStatus status;
}
