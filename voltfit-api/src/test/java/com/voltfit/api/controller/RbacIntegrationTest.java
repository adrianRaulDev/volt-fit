package com.voltfit.api.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.voltfit.api.service.EmailService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;

import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class RbacIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    @MockitoBean
    private EmailService emailService;

    @Test
    @DisplayName("Rotas protegidas devem retornar 401 sem token ou com JWT inválido")
    void unauthenticatedRequestsShouldReturn401() throws Exception {
        mockMvc.perform(get("/api/workouts/routines"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/admin/users"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/workouts/routines")
                        .header("Authorization", "Bearer token.invalido.aqui"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Documentação OpenAPI deve exigir perfil ADMIN")
    void openApiEndpointShouldRequireAdminRole() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/v3/api-docs")
                        .with(httpBasic("atleta@voltfit.app", "123456")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/v3/api-docs")
                        .with(httpBasic("admin@voltfit.app", "admin123")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Endpoint de health deve permanecer público")
    void healthEndpointShouldBePublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    @DisplayName("Perfil USER deve acessar /api/workouts/** e receber 403 em todas as rotas /api/admin/**")
    void userRoleShouldAccessWorkoutsAndBeForbiddenOnAdminRoutes() throws Exception {
        String userJwt = authenticate("atleta@voltfit.app", "123456");

        mockMvc.perform(get("/api/workouts/routines")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/workouts/export/csv")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/requests")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/notifications")
                        .header("Authorization", "Bearer " + userJwt))
                .andExpect(status().isForbidden());

        String newUserPayload = objectMapper.writeValueAsString(Map.of(
                "name", "Intruso",
                "email", "intruso@voltfit.app",
                "password", "123456",
                "role", "ADMIN"
        ));

        mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + userJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(newUserPayload))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Perfil ADMIN deve acessar tanto /api/admin/** quanto /api/workouts/**")
    void adminRoleShouldAccessAdminAndWorkoutRoutes() throws Exception {
        String adminJwt = authenticate("admin@voltfit.app", "admin123");

        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", greaterThanOrEqualTo(2)));

        mockMvc.perform(get("/api/workouts/routines")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk());

        String createBody = objectMapper.writeValueAsString(Map.of(
                "name", "Novo Aluno",
                "email", "aluno.criado@voltfit.app",
                "password", "senha123",
                "role", "USER",
                "goal", "Força"
        ));

        mockMvc.perform(post("/api/admin/users")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("aluno.criado@voltfit.app"))
                .andExpect(jsonPath("$.role").value("USER"));
    }

    @Test
    @DisplayName("Fluxo E2E: solicitar conta -> bloquear login -> notificar Admin -> aprovar -> login liberado")
    void accountRequestAndApprovalFlowShouldWorkEndToEnd() throws Exception {
        String candidateEmail = "candidato@voltfit.app";
        String requestPayload = objectMapper.writeValueAsString(Map.of(
                "name", "Candidato VOLT",
                "email", candidateEmail,
                "password", "senha123",
                "goal", "Hipertrofia"
        ));

        MvcResult reqResult = mockMvc.perform(post("/api/auth/request-account")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.requestId").isNotEmpty())
                .andReturn();

        String requestId = objectMapper.readTree(reqResult.getResponse().getContentAsString())
                .get("requestId").asText();

        verify(emailService).sendHtmlEmail(
                eq("admin@voltfit.app"),
                contains("Nova solicitação de conta"),
                contains(candidateEmail)
        );

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", candidateEmail,
                                "password", "senha123"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("aguarda aprovação")));

        String adminJwt = authenticate("admin@voltfit.app", "admin123");

        mockMvc.perform(get("/api/admin/notifications")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].relatedRequestId").value(requestId));

        mockMvc.perform(post("/api/admin/requests/{id}/approve", requestId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(candidateEmail))
                .andExpect(jsonPath("$.role").value("USER"));

        verify(emailService).sendHtmlEmail(
                eq(candidateEmail),
                contains("aprovada"),
                contains("Candidato VOLT")
        );

        String newUserJwt = authenticate(candidateEmail, "senha123");
        mockMvc.perform(get("/api/workouts/routines")
                        .header("Authorization", "Bearer " + newUserJwt))
                .andExpect(status().isOk());
    }

    private String authenticate(String email, String password) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "email", email,
                "password", password
        ));

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }
}
