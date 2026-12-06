package com.voltfit.api.dto;

import com.voltfit.api.domain.entity.MailSettings;
import com.voltfit.api.domain.enums.Role;
import jakarta.validation.constraints.*;

public final class AdminDtos {

    private AdminDtos() {}

    public record CreateUserRequest(
        @NotBlank String name,
        @NotBlank @Email String email,
        @NotBlank @Size(min = 6) String password,
        @NotNull Role role,
        String goal
    ) {}

    public record RejectRequest(String reason) {}

    public record MailSettingsResponse(
        boolean enabled,
        String notificationEmail,
        String smtpHost,
        Integer smtpPort,
        String smtpUsername,
        String fromAddress,
        boolean smtpAuth,
        boolean starttls,
        boolean hasPassword
    ) {
        public static MailSettingsResponse from(MailSettings m) {
            return new MailSettingsResponse(
                m.isEnabled(),
                m.getNotificationEmail() != null ? m.getNotificationEmail() : "",
                m.getSmtpHost() != null ? m.getSmtpHost() : "",
                m.getSmtpPort() != null ? m.getSmtpPort() : 587,
                m.getSmtpUsername() != null ? m.getSmtpUsername() : "",
                m.getFromAddress() != null ? m.getFromAddress() : "",
                m.isSmtpAuth(),
                m.isStarttls(),
                m.getSmtpPassword() != null && !m.getSmtpPassword().isBlank()
            );
        }
    }

    public record UpdateMailSettingsRequest(
        boolean enabled,
        String notificationEmail,
        String smtpHost,
        @Min(1) @Max(65535) Integer smtpPort,
        String smtpUsername,
        String smtpPassword,
        String fromAddress,
        boolean smtpAuth,
        boolean starttls
    ) {}

    public record TestEmailRequest(String targetEmail) {}
}
