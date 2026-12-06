package com.voltfit.api.service;

import com.voltfit.api.config.JwtService;
import com.voltfit.api.domain.entity.*;
import com.voltfit.api.domain.enums.*;
import com.voltfit.api.dto.AuthDtos.*;
import com.voltfit.api.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final AccountRequestRepository requestRepository;
    private final AppNotificationRepository notificationRepository;
    private final MailSettingsRepository mailSettingsRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final EmailService emailService;
    private final EmailTemplateService templateService;

    public LoginResponse login(LoginRequest dto) {
        String email = dto.email().trim().toLowerCase();

        if (!userRepository.existsByEmailIgnoreCase(email)) {
            requestRepository.findFirstByEmailIgnoreCaseOrderByRequestedAtDesc(email).ifPresent(req -> {
                if (req.getStatus() == RequestStatus.PENDING) {
                    throw new IllegalArgumentException(
                            "Sua solicitação de conta ainda aguarda aprovação do administrador.");
                }
                if (req.getStatus() == RequestStatus.REJECTED) {
                    String reason = req.getRejectionReason() != null ? ": " + req.getRejectionReason() : ".";
                    throw new IllegalArgumentException("Solicitação recusada" + reason);
                }
            });
        }

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(email, dto.password())
        );

        User user = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        String token = jwtService.generateToken(user);
        return new LoginResponse(token, UserSummary.from(user));
    }

    @Transactional
    public AccountRequest requestAccount(AccountRequestDto dto) {
        String email = dto.email().trim().toLowerCase();

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("Já existe uma conta ativa com este e-mail.");
        }
        if (requestRepository.existsByEmailIgnoreCaseAndStatus(email, RequestStatus.PENDING)) {
            throw new IllegalArgumentException("Já existe uma solicitação pendente para este e-mail.");
        }

        AccountRequest saved = requestRepository.save(AccountRequest.builder()
                .name(dto.name().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(dto.password()))
                .goal(dto.goal().trim())
                .status(RequestStatus.PENDING)
                .build());

        notificationRepository.save(AppNotification.builder()
                .recipientRole(Role.ADMIN)
                .relatedRequestId(saved.getId())
                .title("Nova solicitação de conta")
                .message(saved.getName() + " (" + saved.getEmail() + ") solicitou acesso ao VOLT.FIT.")
                .build());

        List<String> recipients = mailSettingsRepository.findById(MailSettings.SINGLETON_ID)
                .map(MailSettings::getNotificationEmail)
                .filter(s -> s != null && !s.isBlank())
                .map(s -> Arrays.stream(s.split("[,;]"))
                        .map(String::trim)
                        .filter(e -> !e.isEmpty())
                        .toList())
                .filter(list -> !list.isEmpty())
                .orElseGet(() -> userRepository.findByRoleAndActiveTrue(Role.ADMIN)
                        .stream()
                        .map(User::getEmail)
                        .toList());

        String html = templateService.buildNewRequestEmail(
                saved.getName(),
                saved.getEmail(),
                saved.getGoal()
        );

        recipients.forEach(dest ->
                emailService.sendHtmlEmail(
                        dest,
                        "⚡ [VOLT.FIT] Nova solicitação de conta: " + saved.getName(),
                        html
                )
        );

        return saved;
    }
}
