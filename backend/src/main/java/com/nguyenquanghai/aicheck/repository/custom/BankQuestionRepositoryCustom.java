package com.nguyenquanghai.aicheck.repository.custom;

import java.util.List;
import java.util.UUID;
import com.nguyenquanghai.aicheck.dto.response.teacher.ListBankQuestionResponse;

public interface BankQuestionRepositoryCustom {
    List<ListBankQuestionResponse> findBankQuestionsByTeacherId(UUID teacherId);
}