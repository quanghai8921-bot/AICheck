package com.nguyenquanghai.aicheck.dto.response.teacher;

import lombok.*;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class TeacherProfileResponse {

    private UUID teacherId;
    private String teacherCode;
    private String fullName;
    private String email;
    private UUID subjectId;
    private String subjectCode;
    private String subjectName;
}
