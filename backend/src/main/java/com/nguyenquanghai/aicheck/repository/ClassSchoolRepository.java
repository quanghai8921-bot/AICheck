package com.nguyenquanghai.aicheck.repository;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import com.nguyenquanghai.aicheck.entity.ClassSchool;
import com.nguyenquanghai.aicheck.repository.custom.ClassSchoolRepositoryCustom;

public interface ClassSchoolRepository extends JpaRepository<ClassSchool, UUID>, ClassSchoolRepositoryCustom {

    boolean existsByClassCodeIgnoreCase(String classCode);
}
