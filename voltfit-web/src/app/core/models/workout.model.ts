export type SetType = 'W' | 'N' | 'D' | 'F';
export type LoadIncrement = 1 | 2 | 2.5 | 5;

export interface RoutineExercise {
  id: string;
  name: string;
  muscleGroup: string;
  targetSets: number;
  repMin: number;
  repMax: number;
  targetRir: number;
  increment: LoadIncrement;
  restSeconds: number;
  notes?: string;
}

export interface Routine {
  id: string;
  name: string;
  splitTag: string;
  exercises: RoutineExercise[];
}

export interface LoggedSet {
  type: SetType;
  weight: number;
  reps: number;
  rir: number;
  completed: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  notes: string;
  sets: LoggedSet[];
}

export interface WorkoutSession {
  id: string;
  routineId: string;
  routineName: string;
  date: string;
  durationMin: number;
  totalVolume: number;
  exercises: LoggedExercise[];
}

export interface BodyMetric {
  id: string;
  date: string;
  weightKg: number;
  waistCm?: number;
  armCm?: number;
  chestCm?: number;
}

export interface EpleySuggestion {
  lastWeight: number;
  lastReps: number;
  lastRir: number;
  estimated1RM: number;
  suggestedWeight: number;
  suggestedReps: number;
  cappedBySafety: boolean;
  actionLabel: string;
  explanation: string;
}

export interface UserWorkoutState {
  weeklyGoal: number;
  routines: Routine[];
  sessions: WorkoutSession[];
  metrics: BodyMetric[];
}
