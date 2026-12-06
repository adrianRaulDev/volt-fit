package com.voltfit.api.domain.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.voltfit.api.domain.enums.RequestStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "account_requests")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AccountRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String email;

    @JsonIgnore
    @Column(nullable = false)
    private String passwordHash;

    @Column(nullable = false)
    private String goal;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private RequestStatus status = RequestStatus.PENDING;

    @Builder.Default
    private Instant requestedAt = Instant.now();

    private Instant reviewedAt;
    private String reviewedBy;
    private String rejectionReason;
}
