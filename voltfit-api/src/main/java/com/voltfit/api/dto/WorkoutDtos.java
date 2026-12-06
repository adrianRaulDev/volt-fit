package com.voltfit.api.dto;

import com.voltfit.api.domain.entity.Routine.RoutineExerciseJson;
import com.voltfit.api.domain.entity.WorkoutSession.LoggedExerciseJson;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class WorkoutDtos {

    private WorkoutDtos() {}

    public record CreateRoutineRequest(
        @NotBlank String name,
        String splitTag,
        @NotEmpty List<RoutineExerciseJson> exercises
    ) {}

    public record CreateSessionRequest(
        UUID routineId,
        @NotBlank String routineName,
        @NotNull LocalDate date,
        int durationMin,
        @NotEmpty List<LoggedExerciseJson> exercises
    ) {}

    public record CreateMetricRequest(
        @NotNull LocalDate date,
        @NotNull @Positive Double weightKg,
        Double waistCm,
        Double armCm,
        Double chestCm
    ) {}

    public record EpleySuggestionResponse(
        double lastWeight,
        int lastReps,
        int lastRir,
        double estimated1RM,
        double suggestedWeight,
        int suggestedReps,
        boolean cappedBySafety,
        String actionLabel,
        String explanation
    ) {}
}
