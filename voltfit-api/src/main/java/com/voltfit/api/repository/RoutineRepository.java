package com.voltfit.api.repository;

import com.voltfit.api.domain.entity.Routine;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoutineRepository extends JpaRepository<Routine, UUID> {
    List<Routine> findByUserId(UUID userId);
    Optional<Routine> findByIdAndUserId(UUID id, UUID userId);
}
