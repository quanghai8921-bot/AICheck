package com.nguyenquanghai.aicheck.repository;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import com.nguyenquanghai.aicheck.entity.User;
import com.nguyenquanghai.aicheck.repository.custom.UserRepositoryCustom;

public interface UserRepository extends JpaRepository<User, UUID>, UserRepositoryCustom {
}
