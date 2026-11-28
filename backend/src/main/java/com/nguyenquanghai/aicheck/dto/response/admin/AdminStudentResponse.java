package com.nguyenquanghai.aicheck.dto.response.admin;

import java.time.LocalDateTime;
import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminStudentResponse {
    private UUID userId;
    private String fullName;
    private LocalDateTime dateOfBirth;
    private String phoneNumber;
    private String email;
    private String sex;
    private String identificationCard;
    private String address;
    private String status;
    private LocalDateTime createdAt;

    private String studentCode;
    private UUID majorId;
    private String majorCode;
    private String majorName;
    private Short semester;
    private Integer startYear;
    private Integer endYear;
    private UUID classId;
    private String classCode;
}
