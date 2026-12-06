package com.voltfit.api.repository;

import com.voltfit.api.domain.entity.AppNotification;
import com.voltfit.api.domain.enums.Role;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface AppNotificationRepository extends JpaRepository<AppNotification, UUID> {
    List<AppNotification> findByRecipientRoleOrderByCreatedAtDesc(Role role);
    long countByRecipientRoleAndReadFalse(Role role);
}
