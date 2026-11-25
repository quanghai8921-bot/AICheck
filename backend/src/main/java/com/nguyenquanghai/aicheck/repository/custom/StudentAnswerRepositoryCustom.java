package com.nguyenquanghai.aicheck.repository.custom;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.student.PreviousStylometryResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.DetailAnswerOfStudentResponse;

public interface StudentAnswerRepositoryCustom {
    List<DetailAnswerOfStudentResponse> TeacherViewAnswerOfStudent(UUID historyId);

    // Check whether the student already has any Stylometry report stored in the system
    boolean existsStylometryByStudentId(UUID studentId);

    // Retrieve the student's most recent Stylometry baseline
    Optional<PreviousStylometryResponse> findLatestStylometryByStudentId(UUID studentId);
}
