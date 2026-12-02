package com.nguyenquanghai.aicheck.dto.response.admin;

import java.util.List;
import java.util.UUID;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AssignClassesToTeacherResponse {
    private UUID teacherId;
    private String teacherCode;
    private String fullName;
    private int assignedCount;
    private List<AdminClassSchoolResponse> classes;
}
