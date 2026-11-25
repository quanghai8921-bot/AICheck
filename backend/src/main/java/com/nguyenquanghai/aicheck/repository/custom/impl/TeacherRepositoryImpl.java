package com.nguyenquanghai.aicheck.repository.custom.impl;

import com.nguyenquanghai.aicheck.repository.UserRepository;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.teacher.TeacherProfileResponse;
import com.nguyenquanghai.aicheck.entity.QSubject;
import com.nguyenquanghai.aicheck.entity.QTeacher;
import com.nguyenquanghai.aicheck.entity.QUser;
import com.nguyenquanghai.aicheck.repository.custom.TeacherRepositoryCustom;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;

import org.springframework.stereotype.Repository;
import lombok.RequiredArgsConstructor;

@Repository
@RequiredArgsConstructor
public class TeacherRepositoryImpl implements TeacherRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    private final QTeacher teacher = QTeacher.teacher;
    private final QSubject subject = QSubject.subject;
    private final QUser user = QUser.user;

    // Teacher profile together with the subject they teach
    public TeacherProfileResponse TeacherProfile(UUID teacherId) {
        return queryFactory
                .select(Projections.constructor(
                        TeacherProfileResponse.class,
                        teacher.teacherId,
                        teacher.teacherCode,
                        user.fullName,
                        user.email,
                        subject.subjectId,
                        subject.subjectCode,
                        subject.subjectName))
                .from(teacher)
                .innerJoin(teacher.user, user)
                .innerJoin(teacher.subject, subject)
                .where(
                        teacher.teacherId.eq(teacherId))
                .fetchOne();
    }

}
