package com.voltfit.api.repository;

import com.voltfit.api.domain.entity.WorkoutSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkoutSessionRepository extends JpaRepository<WorkoutSession, UUID> {
    List<WorkoutSession> findByUserIdOrderByDateDesc(UUID userId);
}
