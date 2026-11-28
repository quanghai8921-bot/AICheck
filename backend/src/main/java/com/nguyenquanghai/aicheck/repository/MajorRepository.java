package com.nguyenquanghai.aicheck.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.nguyenquanghai.aicheck.entity.Major;
import com.nguyenquanghai.aicheck.repository.custom.MajorRepositoryCustom;

public interface MajorRepository extends JpaRepository<Major, UUID>, MajorRepositoryCustom {

    boolean existsByMajorCodeIgnoreCase(String majorCode);
}
