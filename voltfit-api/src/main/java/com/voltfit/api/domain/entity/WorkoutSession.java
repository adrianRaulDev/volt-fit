package com.voltfit.api.domain.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.voltfit.api.domain.enums.SetType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "workout_sessions")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class WorkoutSession {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    private UUID routineId;

    @Column(nullable = false)
    private String routineName;

    @Column(nullable = false)
    private LocalDate date;

    private int durationMin;
    private double totalVolume;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private List<LoggedExerciseJson> exercises;

    public record LoggedExerciseJson(
        String exerciseId,
        String name,
        String muscleGroup,
        String notes,
        List<LoggedSetJson> sets
    ) {}

    public record LoggedSetJson(
        SetType type,
        double weight,
        int reps,
        int rir,
        boolean completed
    ) {}
}
