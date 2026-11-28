package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;
import java.util.UUID;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminTeacherResponse;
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

    @Override
    public List<AdminTeacherResponse> findTeachersForAdmin(int page, int size) {
        return queryFactory
                .select(Projections.constructor(
                        AdminTeacherResponse.class,
                        teacher.teacherId,
                        user.fullName,
                        user.dateOfBirth,
                        user.phoneNumber,
                        user.email,
                        user.sex,
                        user.identificationCard,
                        user.address,
                        user.status,
                        user.createdAt,
                        teacher.teacherCode,
                        subject.subjectId,
                        subject.subjectCode,
                        subject.subjectName,
                        teacher.experience,
                        teacher.startAt,
                        teacher.endAt))
                .from(teacher)
                .innerJoin(teacher.user, user)
                .innerJoin(teacher.subject, subject)
                .orderBy(user.createdAt.desc(), teacher.teacherId.desc())
                .offset((long) page * size)
                .limit(size)
                .fetch();
    }

    @Override
    public long countTeachersForAdmin() {
        Long total = queryFactory
                .select(teacher.count())
                .from(teacher)
                .innerJoin(teacher.user, user)
                .fetchOne();
        return total != null ? total : 0L;
    }

}
