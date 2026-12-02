package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;

import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminMajorResponse;
import com.nguyenquanghai.aicheck.entity.QMajor;
import com.nguyenquanghai.aicheck.repository.custom.MajorRepositoryCustom;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;

@Repository
@RequiredArgsConstructor
public class MajorRepositoryImpl implements MajorRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    private final QMajor major = QMajor.major;

    @Override
    public List<AdminMajorResponse> findAllMajorsForAdmin() {
        return queryFactory
                .select(Projections.constructor(
                        AdminMajorResponse.class,
                        major.majorId,
                        major.majorCode,
                        major.majorName))
                .from(major)
                .orderBy(major.majorCode.asc())
                .fetch();
    }
}
