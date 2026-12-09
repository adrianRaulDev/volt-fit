package com.voltfit.api.service;

import com.voltfit.api.domain.entity.*;
import com.voltfit.api.domain.entity.Routine.RoutineExerciseJson;
import com.voltfit.api.domain.entity.WorkoutSession.LoggedSetJson;
import com.voltfit.api.domain.enums.SetType;
import com.voltfit.api.dto.WorkoutDtos.*;
import com.voltfit.api.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkoutService {

    private final RoutineRepository routineRepository;
    private final WorkoutSessionRepository sessionRepository;
    private final BodyMetricRepository metricRepository;
    private final UserRepository userRepository;

    public List<Routine> getRoutines(User user) {
        return routineRepository.findByUserId(user.getId());
    }

    public Routine createRoutine(User user, CreateRoutineRequest dto) {
        return routineRepository.save(Routine.builder()
                .user(user)
                .name(dto.name().trim())
                .splitTag(dto.splitTag())
                .exercises(dto.exercises())
                .build());
    }

    @Transactional
    public void deleteRoutine(User user, UUID routineId) {
        Routine routine = routineRepository.findByIdAndUserId(routineId, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Ficha não encontrada."));
        routineRepository.delete(routine);
    }

    public List<WorkoutSession> getSessions(User user) {
        return sessionRepository.findByUserIdOrderByDateDesc(user.getId());
    }

    public WorkoutSession saveSession(User user, CreateSessionRequest dto) {
        double volume = dto.exercises().stream()
                .flatMap(ex -> ex.sets().stream())
                .filter(LoggedSetJson::completed)
                .mapToDouble(s -> s.weight() * s.reps())
                .sum();

        return sessionRepository.save(WorkoutSession.builder()
                .user(user)
                .routineId(dto.routineId())
                .routineName(dto.routineName())
                .date(dto.date())
                .durationMin(dto.durationMin())
                .totalVolume(volume)
                .exercises(dto.exercises())
                .build());
    }

    public List<BodyMetric> getMetrics(User user) {
        return metricRepository.findByUserIdOrderByDateDesc(user.getId());
    }

    public BodyMetric addMetric(User user, CreateMetricRequest dto) {
        return metricRepository.save(BodyMetric.builder()
                .user(user)
                .date(dto.date())
                .weightKg(dto.weightKg())
                .waistCm(dto.waistCm())
                .armCm(dto.armCm())
                .chestCm(dto.chestCm())
                .build());
    }

    @Transactional
    public int updateWeeklyGoal(User user, int goal) {
        int clamped = Math.min(7, Math.max(1, goal));
        user.setWeeklyGoal(clamped);
        userRepository.save(user);
        return clamped;
    }

    public double calculateEpley1RM(double weight, int reps, int rir) {
        if (weight <= 0 || reps <= 0) return 0.0;
        int effectiveReps = reps + Math.max(0, rir);
        return Math.round(weight * (1.0 + effectiveReps / 30.0) * 100.0) / 100.0;
    }

    public Optional<EpleySuggestionResponse> suggestProgression(User user, RoutineExerciseJson ex) {
        List<WorkoutSession> sessions = sessionRepository.findByUserIdOrderByDateDesc(user.getId());

        LoggedSetJson lastBest = null;
        for (WorkoutSession s : sessions) {
            var match = s.getExercises().stream()
                    .filter(e -> e.name().equalsIgnoreCase(ex.name()))
                    .findFirst();
            if (match.isPresent()) {
                lastBest = match.get().sets().stream()
                        .filter(st -> st.type() != SetType.W && st.completed() && st.weight() > 0)
                        .max(Comparator.comparingDouble(st -> calculateEpley1RM(st.weight(), st.reps(), st.rir())))
                        .orElse(null);
                if (lastBest != null) break;
            }
        }
        if (lastBest == null) return Optional.empty();

        double e1rm = calculateEpley1RM(lastBest.weight(), lastBest.reps(), lastBest.rir());
        double inc = ex.increment() > 0 ? ex.increment() : 2.0;

        if ((lastBest.reps() >= ex.repMax() && lastBest.rir() >= ex.targetRir())
                || lastBest.rir() >= ex.targetRir() + 2) {
            double rawTarget = e1rm / (1.0 + (ex.repMin() + ex.targetRir()) / 30.0);
            double maxSafe = lastBest.weight() * 1.05;
            boolean capped = rawTarget > maxSafe;
            double bounded = capped ? maxSafe : Math.max(rawTarget, lastBest.weight() + inc);
            double suggestedWeight = Math.max(inc, Math.round(bounded / inc) * inc);

            return Optional.of(new EpleySuggestionResponse(
                    lastBest.weight(), lastBest.reps(), lastBest.rir(), e1rm,
                    suggestedWeight, ex.repMin(), capped,
                    capped ? "Subir carga (Teto +5%)" : "Subir carga",
                    String.format(Locale.US, "1RM Epley %.1f kg -> Alvo inverso %.1f kg (incremento %.1f kg).",
                            e1rm, rawTarget, inc)
            ));
        }

        int nextReps = lastBest.reps() >= ex.repMin()
                ? Math.min(ex.repMax(), lastBest.reps() + 1)
                : ex.repMin();
        String label = lastBest.reps() >= ex.repMin() ? "+1 repetição" : "Consolidar carga";

        return Optional.of(new EpleySuggestionResponse(
                lastBest.weight(), lastBest.reps(), lastBest.rir(), e1rm,
                lastBest.weight(), nextReps, false, label,
                String.format(Locale.US, "Mantenha %.1f kg buscando %d reps com RIR %d.",
                        lastBest.weight(), nextReps, ex.targetRir())
        ));
    }

    public String exportSessionsCsv(User user) {
        StringBuilder sb = new StringBuilder("Data,Ficha,Exercicio,Serie,Tipo,Carga_kg,Reps,RIR,1RM_Epley\n");
        for (WorkoutSession s : getSessions(user)) {
            for (var ex : s.getExercises()) {
                for (int i = 0; i < ex.sets().size(); i++) {
                    var st = ex.sets().get(i);
                    sb.append(String.format(Locale.US, "%s,\"%s\",\"%s\",%d,%s,%.2f,%d,%d,%.2f\n",
                            s.getDate(), s.getRoutineName(), ex.name(), i + 1,
                            st.type(), st.weight(), st.reps(), st.rir(),
                            calculateEpley1RM(st.weight(), st.reps(), st.rir())
                    ));
                }
            }
        }
        return sb.toString();
    }

    @Transactional
    public Routine updateRoutine(User user, UUID id, CreateRoutineRequest dto) {
        Routine routine = routineRepository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Ficha não encontrada."));

        routine.setName(dto.name().trim());
        routine.setSplitTag(dto.splitTag() != null ? dto.splitTag().trim() : null);
        routine.setExercises(dto.exercises());

        return routineRepository.save(routine);
    }
}
