package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminClassSchoolResponse;
import com.nguyenquanghai.aicheck.entity.QClassSchool;
import com.nguyenquanghai.aicheck.entity.QTeacher;
import com.nguyenquanghai.aicheck.repository.custom.ClassSchoolRepositoryCustom;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;

@Repository
@RequiredArgsConstructor
public class ClassSchoolRepositoryImpl implements ClassSchoolRepositoryCustom {

        private final JPAQueryFactory queryFactory;

        private final QClassSchool classSchool = QClassSchool.classSchool;
        private final QTeacher teacher = QTeacher.teacher;

        @Override
        public List<AdminClassSchoolResponse> findAllClassesForAdmin() {
                return queryFactory
                                .select(Projections.constructor(
                                                AdminClassSchoolResponse.class,
                                                classSchool.classId,
                                                classSchool.classCode))
                                .from(classSchool)
                                .orderBy(classSchool.classCode.asc())
                                .fetch();
        }

        @Override
        public List<AdminClassSchoolResponse> findClassesByTeacherIdForAdmin(UUID teacherId) {
                return queryFactory
                                .select(Projections.constructor(
                                                AdminClassSchoolResponse.class,
                                                classSchool.classId,
                                                classSchool.classCode))
                                .from(teacher)
                                .innerJoin(teacher.classSchools, classSchool)
                                .where(teacher.teacherId.eq(teacherId))
                                .orderBy(classSchool.classCode.asc())
                                .fetch();
        }
}
