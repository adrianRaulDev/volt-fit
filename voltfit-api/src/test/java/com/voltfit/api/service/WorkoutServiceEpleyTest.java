package com.voltfit.api.service;

import com.voltfit.api.domain.entity.Routine.RoutineExerciseJson;
import com.voltfit.api.domain.entity.User;
import com.voltfit.api.domain.entity.WorkoutSession;
import com.voltfit.api.domain.entity.WorkoutSession.LoggedExerciseJson;
import com.voltfit.api.domain.entity.WorkoutSession.LoggedSetJson;
import com.voltfit.api.domain.enums.Role;
import com.voltfit.api.domain.enums.SetType;
import com.voltfit.api.dto.WorkoutDtos.EpleySuggestionResponse;
import com.voltfit.api.repository.BodyMetricRepository;
import com.voltfit.api.repository.RoutineRepository;
import com.voltfit.api.repository.UserRepository;
import com.voltfit.api.repository.WorkoutSessionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkoutServiceEpleyTest {

    @Mock private RoutineRepository routineRepository;
    @Mock private WorkoutSessionRepository sessionRepository;
    @Mock private BodyMetricRepository metricRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private WorkoutService workoutService;

    private User athlete;

    @BeforeEach
    void setUp() {
        athlete = User.builder()
                .id(UUID.randomUUID())
                .name("Atleta Teste")
                .email("atleta@voltfit.app")
                .role(Role.USER)
                .active(true)
                .build();
    }

    @ParameterizedTest(name = "{0}kg x {1} reps (RIR {2}) => 1RM = {3}kg")
    @CsvSource({
            "60.0, 10, 0, 80.0",
            "60.0, 10, 3, 86.0",
            "80.0, 10, 4, 117.33",
            "100.0, 12, 2, 146.67",
            "60.0, 10, -2, 80.0",
            "0.0, 10, 2, 0.0",
            "60.0, 0, 2, 0.0"
    })
    @DisplayName("Deve calcular 1RM pela fórmula de Epley considerando RIR e protegendo valores inválidos")
    void shouldCalculateEpley1RM(double weight, int reps, int rir, double expected1RM) {
        double result = workoutService.calculateEpley1RM(weight, reps, rir);
        assertThat(result).isEqualTo(expected1RM);
    }

    @ParameterizedTest(name = "Incremento {0}kg => carga sugerida {1}kg")
    @CsvSource({
            "1.0, 105.0",
            "2.0, 104.0",
            "2.5, 105.0",
            "5.0, 105.0"
    })
    @DisplayName("Deve subir carga com cálculo inverso e arredondar para o incremento configurado sem ativar o teto de +5%")
    void shouldIncreaseLoadAndRoundToConfiguredIncrement(double increment, double expectedWeight) {
        RoutineExerciseJson exercise = buildExercise("Supino Reto com Barra", 10, 12, 2, increment);
        mockSingleSession("Supino Reto com Barra", List.of(
                new LoggedSetJson(SetType.N, 100.0, 12, 2, true)
        ));

        Optional<EpleySuggestionResponse> suggestion = workoutService.suggestProgression(athlete, exercise);

        assertThat(suggestion).isPresent();
        EpleySuggestionResponse res = suggestion.get();
        assertThat(res.estimated1RM()).isEqualTo(146.67);
        assertThat(res.suggestedWeight()).isEqualTo(expectedWeight);
        assertThat(res.suggestedReps()).isEqualTo(10);
        assertThat(res.cappedBySafety()).isFalse();
        assertThat(res.actionLabel()).isEqualTo("Subir carga");
    }

    @Test
    @DisplayName("Deve limitar o aumento ao teto de segurança de +5% quando o cálculo inverso exceder o limite")
    void shouldApplyFivePercentSafetyCapWhenJumpIsTooLarge() {
        RoutineExerciseJson exercise = buildExercise("Agachamento no Smith", 8, 10, 2, 2.0);
        mockSingleSession("Agachamento no Smith", List.of(
                new LoggedSetJson(SetType.N, 80.0, 10, 4, true)
        ));

        EpleySuggestionResponse res = workoutService.suggestProgression(athlete, exercise).orElseThrow();

        assertThat(res.cappedBySafety()).isTrue();
        assertThat(res.suggestedWeight()).isEqualTo(84.0);
        assertThat(res.suggestedReps()).isEqualTo(8);
        assertThat(res.actionLabel()).isEqualTo("Subir carga (Teto +5%)");
    }

    @Test
    @DisplayName("Deve antecipar subida de carga quando RIR sobrar 2 ou mais pontos mesmo dentro da faixa de reps")
    void shouldIncreaseLoadEarlyWhenRirExceedsTargetByTwo() {
        RoutineExerciseJson exercise = buildExercise("Remada Curvada", 8, 12, 2, 1.0);
        mockSingleSession("Remada Curvada", List.of(
                new LoggedSetJson(SetType.N, 60.0, 9, 4, true)
        ));

        EpleySuggestionResponse res = workoutService.suggestProgression(athlete, exercise).orElseThrow();

        assertThat(res.cappedBySafety()).isTrue();
        assertThat(res.suggestedWeight()).isEqualTo(63.0);
        assertThat(res.suggestedReps()).isEqualTo(8);
    }

    @Test
    @DisplayName("Deve manter carga e sugerir +1 repetição quando desempenho estiver dentro da faixa com RIR no alvo")
    void shouldKeepWeightAndSuggestPlusOneRep() {
        RoutineExerciseJson exercise = buildExercise("Puxada Frontal Aberta", 8, 12, 2, 2.5);
        mockSingleSession("Puxada Frontal Aberta", List.of(
                new LoggedSetJson(SetType.N, 50.0, 9, 2, true)
        ));

        EpleySuggestionResponse res = workoutService.suggestProgression(athlete, exercise).orElseThrow();

        assertThat(res.suggestedWeight()).isEqualTo(50.0);
        assertThat(res.suggestedReps()).isEqualTo(10);
        assertThat(res.cappedBySafety()).isFalse();
        assertThat(res.actionLabel()).isEqualTo("+1 repetição");
    }

    @Test
    @DisplayName("Deve sugerir consolidação de carga quando ficar abaixo do mínimo de repetições")
    void shouldSuggestConsolidationWhenBelowRepMin() {
        RoutineExerciseJson exercise = buildExercise("Desenvolvimento Halteres", 8, 12, 2, 2.0);
        mockSingleSession("Desenvolvimento Halteres", List.of(
                new LoggedSetJson(SetType.F, 24.0, 6, 0, true)
        ));

        EpleySuggestionResponse res = workoutService.suggestProgression(athlete, exercise).orElseThrow();

        assertThat(res.suggestedWeight()).isEqualTo(24.0);
        assertThat(res.suggestedReps()).isEqualTo(8);
        assertThat(res.cappedBySafety()).isFalse();
        assertThat(res.actionLabel()).isEqualTo("Consolidar carga");
    }

    @Test
    @DisplayName("Deve ignorar séries de aquecimento e incompletas, selecionando a melhor série válida por 1RM")
    void shouldIgnoreWarmupAndIncompleteSetsAndPickBestBy1RM() {
        RoutineExerciseJson exercise = buildExercise("Supino Reto com Barra", 8, 12, 2, 2.0);
        mockSingleSession("Supino Reto com Barra", List.of(
                new LoggedSetJson(SetType.W, 120.0, 10, 5, true),
                new LoggedSetJson(SetType.N, 100.0, 10, 2, false),
                new LoggedSetJson(SetType.N, 60.0, 8, 2, true),
                new LoggedSetJson(SetType.N, 62.0, 9, 2, true)
        ));

        EpleySuggestionResponse res = workoutService.suggestProgression(athlete, exercise).orElseThrow();

        assertThat(res.lastWeight()).isEqualTo(62.0);
        assertThat(res.lastReps()).isEqualTo(9);
        assertThat(res.estimated1RM()).isEqualTo(84.73);
        assertThat(res.suggestedWeight()).isEqualTo(62.0);
        assertThat(res.suggestedReps()).isEqualTo(10);
    }

    @Test
    @DisplayName("Deve retornar vazio quando não houver histórico válido para o exercício")
    void shouldReturnEmptyWhenNoValidHistoryExists() {
        RoutineExerciseJson exercise = buildExercise("Rosca Direta", 8, 12, 2, 2.0);
        when(sessionRepository.findByUserIdOrderByDateDesc(athlete.getId())).thenReturn(List.of());

        assertThat(workoutService.suggestProgression(athlete, exercise)).isEmpty();
    }

    private RoutineExerciseJson buildExercise(
            String name, int repMin, int repMax, int targetRir, double increment
    ) {
        return new RoutineExerciseJson(
                UUID.randomUUID().toString(), name, "Geral",
                3, repMin, repMax, targetRir, increment, 90, ""
        );
    }

    private void mockSingleSession(String exerciseName, List<LoggedSetJson> sets) {
        WorkoutSession session = WorkoutSession.builder()
                .id(UUID.randomUUID())
                .user(athlete)
                .routineName("Ficha Teste")
                .date(LocalDate.now().minusDays(2))
                .exercises(List.of(new LoggedExerciseJson(
                        "ex-1", exerciseName, "Geral", "", sets
                )))
                .build();

        when(sessionRepository.findByUserIdOrderByDateDesc(athlete.getId()))
                .thenReturn(List.of(session));
    }
}
