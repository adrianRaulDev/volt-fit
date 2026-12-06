package com.voltfit.api.service;

import com.voltfit.api.domain.entity.*;
import com.voltfit.api.domain.enums.*;
import com.voltfit.api.dto.AdminDtos.*;
import com.voltfit.api.dto.AuthDtos.UserSummary;
import com.voltfit.api.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final AccountRequestRepository requestRepository;
    private final AppNotificationRepository notificationRepository;
    private final MailSettingsRepository mailSettingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final EmailTemplateService templateService;

    public List<AccountRequest> listRequests() {
        return requestRepository.findAllByOrderByRequestedAtDesc();
    }

    public List<UserSummary> listUsers() {
        return userRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(UserSummary::from).toList();
    }

    public List<AppNotification> listNotifications() {
        return notificationRepository.findByRecipientRoleOrderByCreatedAtDesc(Role.ADMIN);
    }

    @Transactional
    public void markAllNotificationsRead() {
        List<AppNotification> list = notificationRepository.findByRecipientRoleOrderByCreatedAtDesc(Role.ADMIN);
        list.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(list);
    }

    @Transactional
    public UserSummary createUser(CreateUserRequest dto) {
        String email = dto.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("Já existe um usuário com este e-mail.");
        }

        User user = userRepository.save(User.builder()
                .name(dto.name().trim())
                .email(email)
                .password(passwordEncoder.encode(dto.password()))
                .role(dto.role())
                .goal(dto.goal() != null ? dto.goal() : "Hipertrofia")
                .active(true)
                .build());

        return UserSummary.from(user);
    }

    @Transactional
    public UserSummary approveRequest(UUID requestId, User admin) {
        AccountRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Solicitação não encontrada."));
        if (req.getStatus() != RequestStatus.PENDING) {
            throw new IllegalArgumentException("Esta solicitação já foi processada.");
        }

        User created = userRepository.save(User.builder()
                .name(req.getName())
                .email(req.getEmail())
                .password(req.getPasswordHash())
                .role(Role.USER)
                .goal(req.getGoal())
                .active(true)
                .build());

        req.setStatus(RequestStatus.APPROVED);
        req.setReviewedAt(Instant.now());
        req.setReviewedBy(admin.getEmail());
        requestRepository.save(req);

        emailService.sendHtmlEmail(
                req.getEmail(),
                "⚡ [VOLT.FIT] Sua conta foi aprovada!",
                templateService.buildAccountApprovedEmail(req.getName())
        );

        return UserSummary.from(created);
    }

    @Transactional
    public AccountRequest rejectRequest(UUID requestId, String reason, User admin) {
        AccountRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Solicitação não encontrada."));
        if (req.getStatus() != RequestStatus.PENDING) {
            throw new IllegalArgumentException("Esta solicitação já foi processada.");
        }

        String finalReason = (reason == null || reason.isBlank())
                ? "Não autorizado pelo administrador." : reason.trim();

        req.setStatus(RequestStatus.REJECTED);
        req.setRejectionReason(finalReason);
        req.setReviewedAt(Instant.now());
        req.setReviewedBy(admin.getEmail());
        AccountRequest saved = requestRepository.save(req);

        emailService.sendHtmlEmail(
                req.getEmail(),
                "[VOLT.FIT] Atualização sobre sua solicitação de conta",
                templateService.buildAccountRejectedEmail(req.getName(), finalReason)
        );

        return saved;
    }

    @Transactional
    public UserSummary toggleUserActive(UUID userId, User admin) {
        if (userId.equals(admin.getId())) {
            throw new IllegalArgumentException("Você não pode desativar sua própria conta.");
        }
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));
        target.setActive(!target.isActive());
        return UserSummary.from(userRepository.save(target));
    }

    public MailSettingsResponse getMailSettings() {
        MailSettings cfg = mailSettingsRepository.findById(MailSettings.SINGLETON_ID)
                .orElseGet(() -> MailSettings.builder()
                        .id(MailSettings.SINGLETON_ID)
                        .enabled(false)
                        .smtpHost("smtp.gmail.com")
                        .smtpPort(587)
                        .smtpAuth(true)
                        .starttls(true)
                        .build());
        return MailSettingsResponse.from(cfg);
    }

    @Transactional
    public MailSettingsResponse updateMailSettings(UpdateMailSettingsRequest dto) {
        MailSettings cfg = mailSettingsRepository.findById(MailSettings.SINGLETON_ID)
                .orElseGet(() -> MailSettings.builder().id(MailSettings.SINGLETON_ID).build());

        String incomingPass = dto.smtpPassword() != null ? dto.smtpPassword().trim() : "";
        String finalPass = !incomingPass.isEmpty() ? incomingPass : cfg.getSmtpPassword();

        if (dto.enabled()) {
            if (dto.smtpHost() == null || dto.smtpHost().isBlank()) {
                throw new IllegalArgumentException("Informe o servidor SMTP (Host) para ativar o envio real.");
            }
            if (dto.smtpAuth() && (dto.smtpUsername() == null || dto.smtpUsername().isBlank()
                    || finalPass == null || finalPass.isBlank())) {
                throw new IllegalArgumentException("Informe usuário e senha/senha de app SMTP para autenticação.");
            }
        }

        cfg.setEnabled(dto.enabled());
        cfg.setNotificationEmail(dto.notificationEmail() != null ? dto.notificationEmail().trim() : "");
        cfg.setSmtpHost(dto.smtpHost() != null ? dto.smtpHost().trim() : "");
        cfg.setSmtpPort(dto.smtpPort() != null ? dto.smtpPort() : 587);
        cfg.setSmtpUsername(dto.smtpUsername() != null ? dto.smtpUsername().trim() : "");
        cfg.setSmtpPassword(finalPass);
        cfg.setFromAddress(dto.fromAddress() != null ? dto.fromAddress().trim() : "");
        cfg.setSmtpAuth(dto.smtpAuth());
        cfg.setStarttls(dto.starttls());
        cfg.setUpdatedAt(Instant.now());

        return MailSettingsResponse.from(mailSettingsRepository.save(cfg));
    }

    public String sendTestEmail(String targetEmail, User admin) {
        String dest = (targetEmail != null && !targetEmail.isBlank()) ? targetEmail.trim() : null;
        if (dest == null) {
            dest = mailSettingsRepository.findById(MailSettings.SINGLETON_ID)
                    .map(MailSettings::getNotificationEmail)
                    .filter(s -> s != null && !s.isBlank())
                    .map(s -> s.split("[,;]")[0].trim())
                    .orElse(admin.getEmail());
        }
        emailService.sendTestEmailSync(dest);
        return dest;
    }
}
