package com.nguyenquanghai.aicheck.repository.custom;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface UserRepositoryCustom {

    List<String> findExistingEmails(Collection<String> emails);

    List<String> findExistingIdentificationCards(Collection<String> cards);

    int updateStatusByUserId(UUID userId, String status);
}
