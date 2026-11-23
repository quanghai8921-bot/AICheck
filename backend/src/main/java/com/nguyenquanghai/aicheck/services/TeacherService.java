package com.nguyenquanghai.aicheck.services;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.nguyenquanghai.aicheck.common.enums.ExamStatus;
import com.nguyenquanghai.aicheck.common.enums.ExamType;
import com.nguyenquanghai.aicheck.common.utils.SecurityUtils;
import com.nguyenquanghai.aicheck.dto.request.teacher.CreateExamRequest;
import com.nguyenquanghai.aicheck.dto.response.teacher.ListBankQuestionResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.ListExamCreatedResponse;
import com.nguyenquanghai.aicheck.dto.response.teacher.TeacherProfileResponse;
import com.nguyenquanghai.aicheck.entity.BankQuestion;
import com.nguyenquanghai.aicheck.entity.Exam;
import com.nguyenquanghai.aicheck.entity.Subject;
import com.nguyenquanghai.aicheck.entity.Teacher;
import com.nguyenquanghai.aicheck.repository.BankQuestionRepository;
import com.nguyenquanghai.aicheck.repository.ExamRepository;
import com.nguyenquanghai.aicheck.repository.SubjectRepository;
import com.nguyenquanghai.aicheck.repository.TeacherRepository;

import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class TeacherService {

    private final BankQuestionRepository bankQuestionRepository;
    private final TeacherRepository teacherRepository;
    private final SubjectRepository subjectRepository;
    private final ExamRepository examRepository;

    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional(readOnly = true)
    public List<ListBankQuestionResponse> getListBankQuestion() {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();
        return bankQuestionRepository.findBankQuestionsByTeacherId(currentTeacherId);
    }

    @Transactional
    public ListExamCreatedResponse createExam(CreateExamRequest request) {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();

        Teacher teacher = teacherRepository.findById(currentTeacherId)
                .orElseThrow(() -> new EntityNotFoundException("Teacher not found"));

        LocalDateTime now = LocalDateTime.now();
        if (!request.getEndAt().isAfter(request.getStartAt())) {
            throw new IllegalArgumentException("endAt must be after startAt");
        }
        if(request.getStartAt().isBefore(now)){
            throw new IllegalArgumentException("StartAt must be after now");
        }
        ExamType type = ExamType.valueOf(request.getType());

        Subject subject = subjectRepository.findById(request.getSubjectId())
                .orElseThrow(() -> new EntityNotFoundException("Subject not found"));
        BankQuestion question = bankQuestionRepository.findById(request.getQuestionId())
                .orElseThrow(() -> new EntityNotFoundException("Question not found"));

        String status = now.isBefore(request.getStartAt())
                ? ExamStatus.PREPARE.name()
                : ExamStatus.OPEN.name();

        String passcode = generatePasscode(6);

        Exam exam = Exam.builder()
                .title(request.getTitle().trim())
                .startAt(request.getStartAt())
                .endAt(request.getEndAt())
                .teacher(teacher)
                .createdAt(now)
                .type(type.name())
                .status(status)
                .passcode(passcode)
                .bankQuestion(question)
                .subject(subject)
                .build();
        Exam saved = examRepository.save(exam);

        return ListExamCreatedResponse.builder()
                .examId(saved.getExamId())
                .title(saved.getTitle())
                .startAt(saved.getStartAt())
                .endAt(saved.getEndAt())
                .createdBy(currentTeacherId)
                .createdAt(saved.getCreatedAt())
                .type(saved.getType())
                .status(saved.getStatus())
                .passcode(saved.getPasscode())
                .questionId(question.getQuestionId())
                .subjectId(subject.getSubjectId().toString())
                .message("Create exam successfully")
                .build();
    }

    private String generatePasscode(int length) {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder sb = new StringBuilder(length);

        for (int i = 0; i < length; i++) {
            sb.append(chars.charAt(RANDOM.nextInt(chars.length())));
        }

        return sb.toString();
    }

    @Transactional(readOnly = true)
    public TeacherProfileResponse getTeacherProfile() {
        UUID currentTeacherId = SecurityUtils.getCurrentUserId();

        Teacher teacher = teacherRepository.findById(currentTeacherId)
                .orElseThrow(() -> new EntityNotFoundException("Teacher not found"));

        TeacherProfileResponse profile = teacherRepository.TeacherProfile(currentTeacherId);
        if (profile == null) {
            throw new EntityNotFoundException("Teacher profile not found");
        }
        return profile;
    }

}