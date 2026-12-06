package com.voltfit.api.repository;

import com.voltfit.api.domain.entity.BodyMetric;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface BodyMetricRepository extends JpaRepository<BodyMetric, UUID> {
    List<BodyMetric> findByUserIdOrderByDateDesc(UUID userId);
}
