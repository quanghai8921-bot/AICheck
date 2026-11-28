package com.nguyenquanghai.aicheck.repository.custom;

import java.util.List;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminTeacherResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.TeacherProfileResponse;

public interface TeacherRepositoryCustom {

    TeacherProfileResponse TeacherProfile(UUID teacherId);

    List<AdminTeacherResponse> findTeachersForAdmin(int page, int size);

    long countTeachersForAdmin();
}
