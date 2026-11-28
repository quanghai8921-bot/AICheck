package com.nguyenquanghai.aicheck.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.nguyenquanghai.aicheck.entity.Teacher;
import com.nguyenquanghai.aicheck.repository.custom.TeacherRepositoryCustom;

public interface TeacherRepository extends JpaRepository<Teacher, UUID>, TeacherRepositoryCustom {
    Optional<Teacher> findByTeacherCode(String teacherCode);

    @Query("SELECT t.teacherCode FROM Teacher t WHERE t.teacherCode IN :codes")
    List<String> findExistingTeacherCodes(@Param("codes") Collection<String> codes);
}
