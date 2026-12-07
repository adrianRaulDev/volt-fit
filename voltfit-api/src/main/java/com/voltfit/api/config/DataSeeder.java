package com.voltfit.api.config;

import com.voltfit.api.domain.entity.User;
import com.voltfit.api.domain.enums.Role;
import com.voltfit.api.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@Profile("!prod")
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder encoder;

    @Override
    public void run(String... args) {
        if (!userRepository.existsByEmailIgnoreCase("admin@voltfit.app")) {
            userRepository.save(User.builder()
                    .name("Administrador VOLT")
                    .email("admin@voltfit.app")
                    .password(encoder.encode("admin123"))
                    .role(Role.ADMIN)
                    .goal("Gestão")
                    .active(true)
                    .build());
        }
        if (!userRepository.existsByEmailIgnoreCase("atleta@voltfit.app")) {
            userRepository.save(User.builder()
                    .name("Atleta Demo")
                    .email("atleta@voltfit.app")
                    .password(encoder.encode("123456"))
                    .role(Role.USER)
                    .goal("Hipertrofia")
                    .active(true)
                    .build());
        }
    }
}
