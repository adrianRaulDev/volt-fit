package com.voltfit.api.controller;

import com.voltfit.api.domain.entity.*;
import com.voltfit.api.domain.entity.Routine.RoutineExerciseJson;
import com.voltfit.api.dto.WorkoutDtos.*;
import com.voltfit.api.service.WorkoutService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/workouts")
@Tag(name = "Treinos & Progressão", description = "Fichas, sessões, motor Epley, medidas corporais e exportação CSV")
@RequiredArgsConstructor
public class WorkoutController {

    private final WorkoutService workoutService;

    @GetMapping("/routines")
    public List<Routine> getRoutines(@AuthenticationPrincipal User user) {
        return workoutService.getRoutines(user);
    }

    @PostMapping("/routines")
    public Routine createRoutine(@AuthenticationPrincipal User user,
                                 @Valid @RequestBody CreateRoutineRequest dto) {
        return workoutService.createRoutine(user, dto);
    }

    @DeleteMapping("/routines/{id}")
    public ResponseEntity<Void> deleteRoutine(@AuthenticationPrincipal User user,
                                              @PathVariable UUID id) {
        workoutService.deleteRoutine(user, id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/sessions")
    public List<WorkoutSession> getSessions(@AuthenticationPrincipal User user) {
        return workoutService.getSessions(user);
    }

    @PostMapping("/sessions")
    public WorkoutSession saveSession(@AuthenticationPrincipal User user,
                                      @Valid @RequestBody CreateSessionRequest dto) {
        return workoutService.saveSession(user, dto);
    }

    @PostMapping("/progression/epley")
    public ResponseEntity<EpleySuggestionResponse> suggest(
            @AuthenticationPrincipal User user,
            @RequestBody RoutineExerciseJson exercise
    ) {
        return workoutService.suggestProgression(user, exercise)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @GetMapping("/metrics")
    public List<BodyMetric> getMetrics(@AuthenticationPrincipal User user) {
        return workoutService.getMetrics(user);
    }

    @PostMapping("/metrics")
    public BodyMetric addMetric(@AuthenticationPrincipal User user,
                                @Valid @RequestBody CreateMetricRequest dto) {
        return workoutService.addMetric(user, dto);
    }

    @PatchMapping("/weekly-goal")
    public Map<String, Integer> updateWeeklyGoal(@AuthenticationPrincipal User user,
                                                 @RequestBody Map<String, Integer> body) {
        int updated = workoutService.updateWeeklyGoal(user, body.getOrDefault("weeklyGoal", 4));
        return Map.of("weeklyGoal", updated);
    }

    @GetMapping(value = "/export/csv", produces = "text/csv")
    public ResponseEntity<String> exportCsv(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=voltfit-treinos.csv")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(workoutService.exportSessionsCsv(user));
    }

    @PutMapping("/routines/{id}")
    public Routine updateRoutine(@AuthenticationPrincipal User user,
                                 @PathVariable UUID id,
                                 @Valid @RequestBody CreateRoutineRequest dto) {
        return workoutService.updateRoutine(user, id, dto);
    }
}
