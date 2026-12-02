package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateUserStatusResponse {
    private UUID userId;
    private String fullName;
    private String email;
    private String previousStatus;
    private String status;
    private boolean keycloakEnabled;
}
