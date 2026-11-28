package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.entity.QUser;
import com.nguyenquanghai.aicheck.repository.custom.UserRepositoryCustom;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;

@Repository
@RequiredArgsConstructor
public class UserRepositoryImpl implements UserRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    private final QUser user = QUser.user;

    @Override
    public List<String> findExistingEmails(Collection<String> emails) {
        if (emails == null || emails.isEmpty()) {
            return Collections.emptyList();
        }
        return queryFactory
                .select(user.email)
                .from(user)
                .where(user.email.in(emails))
                .fetch();
    }

    @Override
    public List<String> findExistingIdentificationCards(Collection<String> cards) {
        if (cards == null || cards.isEmpty()) {
            return Collections.emptyList();
        }
        return queryFactory
                .select(user.identificationCard)
                .from(user)
                .where(user.identificationCard.in(cards))
                .fetch();
    }

    @Override
    public int updateStatusByUserId(UUID userId, String status) {
        long updated = queryFactory
                .update(user)
                .set(user.status, status)
                .where(user.userId.eq(userId))
                .execute();
        return (int) updated;
    }
}
