package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.common.enums.ExamStatus;
import com.nguyenquanghai.aicheck.dto.response.student.ListExamResponse;
import com.nguyenquanghai.aicheck.dto.response.student.QuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.HistoryCreateExamResponse;
import com.nguyenquanghai.aicheck.entity.QBankQuestion;
import com.nguyenquanghai.aicheck.entity.QExam;
import com.nguyenquanghai.aicheck.entity.QSubject;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;
import com.nguyenquanghai.aicheck.repository.custom.ExamRepositoryCustom;

@Repository
@RequiredArgsConstructor
public class ExamRepositoryImpl implements ExamRepositoryCustom {
        private final JPAQueryFactory queryFactory;

        private static final QExam exam = QExam.exam;
        private static final QBankQuestion bankQuestion = QBankQuestion.bankQuestion;
        private static final QSubject subject = QSubject.subject;

        // Which tests did that teacher create history for?
        @Override
        public List<HistoryCreateExamResponse> findExamCreateByTeacherCode(UUID teacherId) {

                return queryFactory
                                .select(Projections.constructor(
                                                HistoryCreateExamResponse.class,
                                                exam.examId,
                                                exam.title,
                                                exam.startAt,
                                                exam.endAt,
                                                exam.teacher.teacherId,
                                                exam.createdAt,
                                                exam.type,
                                                exam.status,
                                                exam.passcode,
                                                bankQuestion.questionId,
                                                bankQuestion.content,
                                                subject.subjectCode))
                                .from(exam)
                                .innerJoin(exam.bankQuestion, bankQuestion)
                                .innerJoin(exam.subject, subject)
                                .where(
                                                exam.teacher.teacherId.eq(teacherId))
                                .orderBy(exam.createdAt.desc())
                                .fetch();
        }

        // Which exams are currently open or about to open by status
        @Override
        public List<ListExamResponse> findExamOpenedOrPrepared() {
                return queryFactory
                                .select(Projections.constructor(
                                                ListExamResponse.class,
                                                exam.examId,
                                                exam.title,
                                                exam.type,
                                                exam.startAt,
                                                exam.endAt,
                                                exam.status,
                                                subject.subjectId,
                                                subject.subjectCode,
                                                subject.subjectName))
                                .from(exam)
                                .innerJoin(exam.subject, subject)
                                .where(
                                                exam.status.in(ExamStatus.OPEN.name(),
                                                                ExamStatus.PREPARE.name()))
                                .orderBy(exam.startAt.desc())
                                .fetch();
        }

        // Which exams are currently open or about to open for student's class
        @Override
        public List<ListExamResponse> findExamOpenedOrPreparedByClassId(UUID classId) {
                return queryFactory
                                .select(Projections.constructor(
                                                ListExamResponse.class,
                                                exam.examId,
                                                exam.title,
                                                exam.type,
                                                exam.startAt,
                                                exam.endAt,
                                                exam.status,
                                                subject.subjectId,
                                                subject.subjectCode,
                                                subject.subjectName))
                                .from(exam)
                                .innerJoin(exam.subject, subject)
                                .where(
                                                exam.classSchool.classId.eq(classId),
                                                exam.status.in(ExamStatus.OPEN.name(),
                                                                ExamStatus.PREPARE.name()))
                                .orderBy(exam.startAt.desc())
                                .fetch();
        }

        // What questions were on that exam?
        @Override
        public QuestionResponse questionForExam(UUID examId) {
                return queryFactory
                                .select(Projections.constructor(
                                                QuestionResponse.class,
                                                exam.examId,
                                                bankQuestion.questionId,
                                                bankQuestion.content))
                                .from(exam)
                                .innerJoin(exam.bankQuestion, bankQuestion)
                                .where(
                                                exam.examId.eq(examId))
                                .fetchOne();
        }
}
