package com.nguyenquanghai.aicheck.repository.custom;

import java.util.List;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminSubjectResponse;

public interface SubjectRepositoryCustom {
    List<AdminSubjectResponse> findAllSubjectsForAdmin();

    List<AdminSubjectResponse> findSubjectsByMajorIdForAdmin(UUID majorId);
}
