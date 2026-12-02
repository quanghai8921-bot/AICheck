package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminMajorResponse {
    private UUID majorId;
    private String majorCode;
    private String majorName;
}
