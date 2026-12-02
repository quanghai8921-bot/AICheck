package com.nguyenquanghai.aicheck.repository.custom;

import java.util.List;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminMajorResponse;

public interface MajorRepositoryCustom {
    List<AdminMajorResponse> findAllMajorsForAdmin();
}
