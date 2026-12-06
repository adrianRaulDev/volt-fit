package com.voltfit.api.repository;

import com.voltfit.api.domain.entity.User;
import com.voltfit.api.domain.enums.Role;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    List<User> findByRoleAndActiveTrue(Role role);
    List<User> findAllByOrderByCreatedAtDesc();
}
