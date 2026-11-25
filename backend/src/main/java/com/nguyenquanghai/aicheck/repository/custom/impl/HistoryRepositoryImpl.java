package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.dto.response.student.HistoryExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.HistoryGradedExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.ReceiveExamOfStudentResponse;
import com.nguyenquanghai.aicheck.entity.QExam;
import com.nguyenquanghai.aicheck.entity.QHistory;
import com.nguyenquanghai.aicheck.entity.QReportAI;
import com.nguyenquanghai.aicheck.entity.QStudent;
import com.nguyenquanghai.aicheck.entity.QStudentAnswer;
import com.nguyenquanghai.aicheck.entity.QSubject;
import com.nguyenquanghai.aicheck.entity.QUser;
import com.querydsl.core.types.Projections;
import com.querydsl.jpa.impl.JPAQueryFactory;

import lombok.RequiredArgsConstructor;
import com.nguyenquanghai.aicheck.repository.custom.HistoryRepositoryCustom;

@Repository
@RequiredArgsConstructor
public class HistoryRepositoryImpl implements HistoryRepositoryCustom {
        private final JPAQueryFactory queryFactory;

        private static final QHistory history = QHistory.history;
        private static final QExam exam = QExam.exam;
        private static final QStudent student = QStudent.student;
        private static final QUser user = QUser.user;
        private static final QReportAI reportAI = QReportAI.reportAI;
        private static final QSubject subject = QSubject.subject;

        // Teacher retrieves student submissions for an exam session
        @Override
        public List<ReceiveExamOfStudentResponse> findStudentSubmissions(UUID examId) {
                QStudentAnswer studentAnswer = QStudentAnswer.studentAnswer;

                return queryFactory
                                .select(Projections.constructor(
                                                ReceiveExamOfStudentResponse.class,
                                                history.historyId,
                                                student.studentId,
                                                student.studentCode,
                                                history.statusSubmission,
                                                history.submissionAt,
                                                history.joinAt,
                                                reportAI.reportId,
                                                reportAI.statusFlag))
                                .from(history)
                                .innerJoin(history.student, student)
                                .leftJoin(studentAnswer).on(studentAnswer.history.historyId.eq(history.historyId))
                                .leftJoin(studentAnswer.reportAI, reportAI)
                                .where(history.exam.examId.eq(examId))
                                .fetch();
        }

        // Teacher retrieves graded submission history
        @Override
        public List<HistoryGradedExamResponse> findExamGradedByTeacher(UUID historyId, UUID teacherId) {

                return queryFactory
                                .select(Projections.constructor(
                                                HistoryGradedExamResponse.class,
                                                history.historyId,
                                                exam.examId,
                                                exam.title,
                                                student.studentId,
                                                student.studentCode,
                                                history.score,
                                                history.feedback,
                                                history.statusGrading))

                                .from(history)
                                .innerJoin(history.exam, exam)
                                .innerJoin(history.student, student)
                                .where(
                                                history.historyId.eq(historyId),
                                                history.teacher.teacherId.eq(teacherId))
                                .fetch();
        }

        // Student retrieves their exam participation and result history
        @Override
        public List<HistoryExamResponse> findStudentExamHistory(UUID studentId) {
                return queryFactory
                                .select(Projections.constructor(
                                                HistoryExamResponse.class,
                                                history.historyId,
                                                exam.examId,
                                                exam.title,
                                                subject.subjectCode,
                                                subject.subjectName,
                                                history.score,
                                                history.feedback,
                                                history.statusSubmission,
                                                history.statusGrading,
                                                history.submissionAt))
                                .from(history)
                                .innerJoin(history.exam, exam)
                                .leftJoin(exam.subject, subject)
                                .where(history.student.studentId.eq(studentId))
                                .orderBy(history.submissionAt.desc())
                                .fetch();
        }

}
