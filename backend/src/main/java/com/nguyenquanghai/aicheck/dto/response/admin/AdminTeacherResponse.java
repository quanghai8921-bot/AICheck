package com.nguyenquanghai.aicheck.dto.response.admin;

import java.time.LocalDateTime;
import java.util.UUID;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminTeacherResponse {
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

    private String teacherCode;
    private UUID subjectId;
    private String subjectCode;
    private String subjectName;
    private Integer experience;
    private Integer startYear;
    private Integer endYear;
}
