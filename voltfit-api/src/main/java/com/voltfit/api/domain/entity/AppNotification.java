package com.voltfit.api.domain.entity;

import com.voltfit.api.domain.enums.Role;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "app_notifications")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AppNotification {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role recipientRole;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, length = 500)
    private String message;

    private UUID relatedRequestId;

    @Builder.Default
    @Column(nullable = false)
    private boolean read = false;

    @Builder.Default
    private Instant createdAt = Instant.now();
}
