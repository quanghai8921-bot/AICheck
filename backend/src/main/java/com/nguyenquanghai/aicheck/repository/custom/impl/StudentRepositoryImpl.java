package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminStudentResponse;
import com.nguyenquanghai.aicheck.entity.ClassSchool;
import com.nguyenquanghai.aicheck.entity.QClassSchool;
import com.nguyenquanghai.aicheck.entity.QMajor;
import com.nguyenquanghai.aicheck.entity.QStudent;
import com.nguyenquanghai.aicheck.entity.QUser;
import com.nguyenquanghai.aicheck.repository.custom.StudentRepositoryCustom;
import com.querydsl.core.types.Projections;
import com.querydsl.core.types.dsl.BooleanExpression;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;

@Repository
@RequiredArgsConstructor
public class StudentRepositoryImpl implements StudentRepositoryCustom {

    private final JPAQueryFactory queryFactory;

    private final QStudent student = QStudent.student;
    private final QUser user = QUser.user;
    private final QMajor major = QMajor.major;
    private final QClassSchool classSchool = QClassSchool.classSchool;

    @Override
    public List<AdminStudentResponse> findStudentsForAdmin(int page, int size) {
        return fetchStudents(null, page, size);
    }

    @Override
    public long countStudentsForAdmin() {
        return countStudents(null);
    }

    @Override
    public List<AdminStudentResponse> findStudentsByMajorId(UUID majorId, int page, int size) {
        return fetchStudents(majorId, page, size);
    }

    @Override
    public long countStudentsByMajorId(UUID majorId) {
        return countStudents(majorId);
    }

    @Override
    public List<String> findExistingStudentCodes(Collection<String> codes) {
        if (codes == null || codes.isEmpty()) {
            return Collections.emptyList();
        }
        return queryFactory
                .select(student.studentCode)
                .from(student)
                .where(student.studentCode.in(codes))
                .fetch();
    }

    @Override
    public int assignClassToStudents(ClassSchool targetClass, Collection<UUID> studentIds) {
        if (studentIds == null || studentIds.isEmpty()) {
            return 0;
        }
        long updated = queryFactory
                .update(student)
                .set(student.classSchool, targetClass)
                .where(student.studentId.in(studentIds))
                .execute();
        return (int) updated;
    }

    private List<AdminStudentResponse> fetchStudents(UUID majorId, int page, int size) {
        BooleanExpression majorFilter = majorId != null ? major.majorId.eq(majorId) : null;

        return queryFactory
                .select(Projections.constructor(
                        AdminStudentResponse.class,
                        student.studentId,
                        user.fullName,
                        user.dateOfBirth,
                        user.phoneNumber,
                        user.email,
                        user.sex,
                        user.identificationCard,
                        user.address,
                        user.status,
                        user.createdAt,
                        student.studentCode,
                        major.majorId,
                        major.majorCode,
                        major.majorName,
                        student.semester,
                        student.startAt,
                        student.endAt,
                        classSchool.classId,
                        classSchool.classCode))
                .from(student)
                .innerJoin(student.user, user)
                .innerJoin(student.major, major)
                .leftJoin(student.classSchool, classSchool)
                .where(majorFilter)
                .orderBy(user.createdAt.desc(), student.studentId.desc())
                .offset((long) page * size)
                .limit(size)
                .fetch();
    }

    private long countStudents(UUID majorId) {
        BooleanExpression majorFilter = majorId != null ? student.major.majorId.eq(majorId) : null;

        Long total = queryFactory
                .select(student.count())
                .from(student)
                .innerJoin(student.user, user)
                .where(majorFilter)
                .fetchOne();
        return total != null ? total : 0L;
    }
}
