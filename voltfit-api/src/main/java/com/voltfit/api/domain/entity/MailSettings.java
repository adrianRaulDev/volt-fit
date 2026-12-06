package com.voltfit.api.domain.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "mail_settings")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MailSettings {

    public static final Long SINGLETON_ID = 1L;

    @Id
    @Builder.Default
    private Long id = SINGLETON_ID;

    @Builder.Default
    @Column(nullable = false)
    private boolean enabled = false;

    @Column(length = 500)
    private String notificationEmail;

    private String smtpHost;

    @Builder.Default
    @Column(nullable = false)
    private Integer smtpPort = 587;

    private String smtpUsername;

    @JsonIgnore
    private String smtpPassword;

    private String fromAddress;

    @Builder.Default
    @Column(nullable = false)
    private boolean smtpAuth = true;

    @Builder.Default
    @Column(nullable = false)
    private boolean starttls = true;

    @Builder.Default
    @Column(nullable = false)
    private Instant updatedAt = Instant.now();
}
