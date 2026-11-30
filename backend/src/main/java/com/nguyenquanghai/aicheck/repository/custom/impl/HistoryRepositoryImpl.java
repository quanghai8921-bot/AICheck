package com.nguyenquanghai.aicheck.repository.custom.impl;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Repository;

import com.nguyenquanghai.aicheck.common.enums.GradingStatus;
import com.nguyenquanghai.aicheck.common.enums.SubmissionStatus;
import com.nguyenquanghai.aicheck.dto.response.student.HistoryExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.HistoryGradedExamResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.ReceiveExamOfStudentResponse;
import com.nguyenquanghai.aicheck.entity.QClassSchool;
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

        // Teacher retrieves all students in the exam's class along with their
        // submission & AI report status
        @Override
        public List<ReceiveExamOfStudentResponse> findStudentSubmissions(UUID examId, UUID classId) {
                QStudentAnswer studentAnswer = QStudentAnswer.studentAnswer;

                return queryFactory
                                .select(Projections.constructor(
                                                ReceiveExamOfStudentResponse.class,
                                                history.historyId,
                                                student.studentId,
                                                student.studentCode,
                                                user.fullName,
                                                history.statusJoin,
                                                history.joinAt,
                                                history.statusSubmission
                                                                .coalesce(SubmissionStatus.NOT_SUBMITTED.name()),
                                                history.submissionAt,
                                                history.statusGrading,
                                                history.score,
                                                history.gradeAt,
                                                reportAI.reportId,
                                                reportAI.statusFlag))
                                .from(student)
                                .innerJoin(student.user, user)
                                .leftJoin(history).on(
                                                history.student.studentId.eq(student.studentId)
                                                                .and(history.exam.examId.eq(examId)))
                                .leftJoin(studentAnswer).on(studentAnswer.answerId.eq(history.historyId))
                                .leftJoin(studentAnswer.reportAI, reportAI)
                                .where(
                                                student.classSchool.classId.eq(classId),
                                                history.statusGrading.isNull()
                                                                .or(history.statusGrading
                                                                                .ne(GradingStatus.GRADED.name())))
                                .orderBy(
                                                history.submissionAt.desc().nullsLast(),
                                                history.joinAt.desc().nullsLast(),
                                                student.studentCode.asc())
                                .fetch();
        }

        // Teacher retrieves graded submission history (optionally filtered by examId)
        @Override
        public List<HistoryGradedExamResponse> findExamGradedByTeacher(UUID teacherId, UUID examId) {
                QClassSchool classSchool = QClassSchool.classSchool;

                return queryFactory
                                .select(Projections.constructor(
                                                HistoryGradedExamResponse.class,
                                                history.historyId,
                                                exam.examId,
                                                exam.title,
                                                classSchool.classCode,
                                                student.studentId,
                                                student.studentCode,
                                                user.fullName,
                                                history.score,
                                                history.feedback,
                                                history.statusGrading,
                                                history.gradeAt))
                                .from(history)
                                .innerJoin(history.exam, exam)
                                .innerJoin(exam.classSchool, classSchool)
                                .innerJoin(history.student, student)
                                .innerJoin(student.user, user)
                                .where(
                                                history.teacher.teacherId.eq(teacherId),
                                                history.statusGrading.eq(GradingStatus.GRADED.name()),
                                                examId != null ? exam.examId.eq(examId) : null)
                                .orderBy(history.gradeAt.desc().nullsLast())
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
                                .innerJoin(exam.subject, subject)
                                .where(history.student.studentId.eq(studentId))
                                .orderBy(history.submissionAt.desc())
                                .fetch();
        }

}
