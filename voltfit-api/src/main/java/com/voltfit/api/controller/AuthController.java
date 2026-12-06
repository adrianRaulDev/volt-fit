package com.voltfit.api.controller;

import com.voltfit.api.dto.AuthDtos.*;
import com.voltfit.api.service.AuthService;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Autenticação", description = "Login JWT e solicitação de criação de conta")
@SecurityRequirements
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest dto) {
        return ResponseEntity.ok(authService.login(dto));
    }

    @PostMapping("/request-account")
    public ResponseEntity<Map<String, Object>> requestAccount(@Valid @RequestBody AccountRequestDto dto) {
        var saved = authService.requestAccount(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "requestId", saved.getId(),
                "message", "Solicitação enviada! O administrador recebeu notificação no app e por e-mail."
        ));
    }
}
