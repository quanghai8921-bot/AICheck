package com.nguyenquanghai.aicheck.repository.custom;

import java.util.List;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.ListBankQuestionResponse;

public interface BankQuestionRepositoryCustom {
    List<ListBankQuestionResponse> findBankQuestionsByTeacherId(UUID teacherId);

    List<AdminBankQuestionResponse> findBankQuestionsBySubjectIdForAdmin(UUID subjectId, int page, int size);

    long countBankQuestionsBySubjectIdForAdmin(UUID subjectId);

    boolean existsDuplicateContentInSubject(UUID subjectId, String normalizedContent);
}