package com.voltfit.api.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    public static final String SECURITY_SCHEME_NAME = "bearerAuth";

    @Bean
    public OpenAPI voltFitOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("VOLT.FIT API")
                        .version("1.0.0")
                        .description("API REST para gestão de treinos, progressão Epley (1RM/RIR), RBAC e aprovação de contas.")
                        .contact(new Contact().name("VOLT.FIT").email("admin@voltfit.app")))
                .addSecurityItem(new SecurityRequirement().addList(SECURITY_SCHEME_NAME))
                .components(new Components()
                        .addSecuritySchemes(SECURITY_SCHEME_NAME,
                                new SecurityScheme()
                                        .name(SECURITY_SCHEME_NAME)
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")
                                        .description("Cole apenas o token JWT retornado em POST /api/auth/login (sem o prefixo Bearer).")));
    }
}
