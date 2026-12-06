package com.voltfit.api.controller;

import com.voltfit.api.domain.entity.*;
import com.voltfit.api.dto.AdminDtos.*;
import com.voltfit.api.dto.AuthDtos.UserSummary;
import com.voltfit.api.service.AdminService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@Tag(name = "Administração", description = "Gestão de usuários, solicitações de conta, alertas e configuração de e-mail (ROLE_ADMIN)")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/requests")
    public List<AccountRequest> listRequests() {
        return adminService.listRequests();
    }

    @PostMapping("/requests/{id}/approve")
    public UserSummary approve(@PathVariable UUID id, @AuthenticationPrincipal User admin) {
        return adminService.approveRequest(id, admin);
    }

    @PostMapping("/requests/{id}/reject")
    public AccountRequest reject(
            @PathVariable UUID id,
            @RequestBody(required = false) RejectRequest dto,
            @AuthenticationPrincipal User admin
    ) {
        return adminService.rejectRequest(id, dto != null ? dto.reason() : null, admin);
    }

    @GetMapping("/users")
    public List<UserSummary> listUsers() {
        return adminService.listUsers();
    }

    @PostMapping("/users")
    public ResponseEntity<UserSummary> createUser(@Valid @RequestBody CreateUserRequest dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminService.createUser(dto));
    }

    @PatchMapping("/users/{id}/toggle-active")
    public UserSummary toggleActive(@PathVariable UUID id, @AuthenticationPrincipal User admin) {
        return adminService.toggleUserActive(id, admin);
    }

    @GetMapping("/notifications")
    public List<AppNotification> listNotifications() {
        return adminService.listNotifications();
    }

    @PatchMapping("/notifications/read-all")
    public ResponseEntity<Void> markAllRead() {
        adminService.markAllNotificationsRead();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/mail-settings")
    public MailSettingsResponse getMailSettings() {
        return adminService.getMailSettings();
    }

    @PutMapping("/mail-settings")
    public MailSettingsResponse updateMailSettings(@Valid @RequestBody UpdateMailSettingsRequest dto) {
        return adminService.updateMailSettings(dto);
    }

    @PostMapping("/mail-settings/test")
    public Map<String, String> testMailSettings(
            @RequestBody(required = false) TestEmailRequest dto,
            @AuthenticationPrincipal User admin
    ) {
        String sentTo = adminService.sendTestEmail(dto != null ? dto.targetEmail() : null, admin);
        return Map.of("message", "E-mail de teste enviado para " + sentTo + "!");
    }
}
