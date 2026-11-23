package com.nguyenquanghai.aicheck.repository.custom;

import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.teacher.TeacherProfileResponse;

public interface TeacherRepositoryCustom {

    TeacherProfileResponse TeacherProfile(UUID teacherId);
}
