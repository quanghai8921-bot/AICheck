package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.dto.response.admin.AdminBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.ListBankQuestionResponse;
import com.nguyenquanghai.aicheck.entity.QBankQuestion;
import com.nguyenquanghai.aicheck.entity.QSubject;
import com.nguyenquanghai.aicheck.entity.QTeacher;
import com.nguyenquanghai.aicheck.repository.custom.BankQuestionRepositoryCustom;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;

@Repository
@RequiredArgsConstructor
public class BankQuestionRepositoryImpl implements BankQuestionRepositoryCustom {

        private final JPAQueryFactory queryFactory;
        private static final QBankQuestion bankQuestion = QBankQuestion.bankQuestion;
        private static final QSubject subject = QSubject.subject;
        private static final QTeacher teacher = QTeacher.teacher;

        @Override
        public List<ListBankQuestionResponse> findBankQuestionsByTeacherId(UUID teacherId) {
                return queryFactory
                                .select(Projections.constructor(
                                                ListBankQuestionResponse.class,
                                                bankQuestion.questionId,
                                                bankQuestion.content,
                                                bankQuestion.subject.subjectId))
                                .from(bankQuestion)
                                .innerJoin(teacher)
                                .on(bankQuestion.subject.subjectId.eq(teacher.subject.subjectId))
                                .where(teacher.teacherId.eq(teacherId))
                                .fetch();
        }

        @Override
        public List<AdminBankQuestionResponse> findBankQuestionsBySubjectIdForAdmin(UUID subjectId, int page,
                        int size) {
                return queryFactory
                                .select(Projections.constructor(
                                                AdminBankQuestionResponse.class,
                                                bankQuestion.questionId,
                                                bankQuestion.content,
                                                subject.subjectId,
                                                subject.subjectCode,
                                                subject.subjectName,
                                                bankQuestion.createdAt))
                                .from(bankQuestion)
                                .innerJoin(bankQuestion.subject, subject)
                                .where(subject.subjectId.eq(subjectId))
                                .orderBy(bankQuestion.createdAt.desc(), bankQuestion.questionId.desc())
                                .offset((long) page * size)
                                .limit(size)
                                .fetch();
        }

        @Override
        public long countBankQuestionsBySubjectIdForAdmin(UUID subjectId) {
                Long total = queryFactory
                                .select(bankQuestion.count())
                                .from(bankQuestion)
                                .where(bankQuestion.subject.subjectId.eq(subjectId))
                                .fetchOne();
                if (total == null) {
                        return 0L;
                }
                return total;
        }

        @Override
        public boolean existsDuplicateContentInSubject(UUID subjectId, String normalizedContent) {
                Integer existing = queryFactory
                                .selectOne()
                                .from(bankQuestion)
                                .where(
                                                bankQuestion.subject.subjectId.eq(subjectId),
                                                bankQuestion.content.trim().equalsIgnoreCase(normalizedContent))
                                .fetchFirst();
                return existing != null;
        }
}