package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminSubjectResponse;
import com.nguyenquanghai.aicheck.entity.QMajor;
import com.nguyenquanghai.aicheck.entity.QSubject;
import com.nguyenquanghai.aicheck.repository.custom.SubjectRepositoryCustom;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;

@Repository
@RequiredArgsConstructor
public class SubjectRepositoryImpl implements SubjectRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    private final QSubject subject = QSubject.subject;
    private final QMajor major = QMajor.major;

    @Override
    public List<AdminSubjectResponse> findAllSubjectsForAdmin() {
        return queryFactory
                .select(Projections.constructor(
                        AdminSubjectResponse.class,
                        subject.subjectId,
                        subject.subjectCode,
                        subject.subjectName))
                .from(subject)
                .orderBy(subject.subjectCode.asc())
                .fetch();
    }

    @Override
    public List<AdminSubjectResponse> findSubjectsByMajorIdForAdmin(UUID majorId) {
        return queryFactory
                .select(Projections.constructor(
                        AdminSubjectResponse.class,
                        subject.subjectId,
                        subject.subjectCode,
                        subject.subjectName))
                .from(major)
                .innerJoin(major.subject, subject)
                .where(major.majorId.eq(majorId))
                .orderBy(subject.subjectCode.asc())
                .fetch();
    }
}
