package com.nguyenquanghai.aicheck.repository.custom;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminStudentResponse;
import com.nguyenquanghai.aicheck.entity.ClassSchool;

public interface StudentRepositoryCustom {

    List<AdminStudentResponse> findStudentsForAdmin(int page, int size);

    long countStudentsForAdmin();

    List<AdminStudentResponse> findStudentsByMajorId(UUID majorId, int page, int size);

    long countStudentsByMajorId(UUID majorId);

    List<String> findExistingStudentCodes(Collection<String> codes);

    int assignClassToStudents(ClassSchool classSchool, Collection<UUID> studentIds);
}
