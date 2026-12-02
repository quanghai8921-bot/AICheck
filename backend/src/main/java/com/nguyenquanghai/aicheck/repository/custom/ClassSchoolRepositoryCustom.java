package com.nguyenquanghai.aicheck.repository.custom;

import java.util.List;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminClassSchoolResponse;

public interface ClassSchoolRepositoryCustom {
    List<AdminClassSchoolResponse> findAllClassesForAdmin();

    List<AdminClassSchoolResponse> findClassesByTeacherIdForAdmin(UUID teacherId);
}
