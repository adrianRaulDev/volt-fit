package com.voltfit.api.dto;

import com.voltfit.api.domain.entity.User;
import com.voltfit.api.domain.enums.Role;
import jakarta.validation.constraints.*;

import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {}

    public record LoginRequest(
        @NotBlank @Email String email,
        @NotBlank String password
    ) {}

    public record AccountRequestDto(
        @NotBlank @Size(min = 3) String name,
        @NotBlank @Email String email,
        @NotBlank @Size(min = 6) String password,
        @NotBlank String goal
    ) {}

    public record UserSummary(
        UUID id, String name, String email, Role role, String goal, Integer weeklyGoal, boolean active
    ) {
        public static UserSummary from(User u) {
            return new UserSummary(u.getId(), u.getName(), u.getEmail(), u.getRole(),
                    u.getGoal(), u.getWeeklyGoal(), u.isActive());
        }
    }

    public record LoginResponse(String token, UserSummary user) {}
}
