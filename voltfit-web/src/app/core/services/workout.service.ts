import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  BodyMetric,
  EpleySuggestion,
  LoadIncrement,
  Routine,
  RoutineExercise,
  UserWorkoutState,
  WorkoutSession,
} from '../models/workout.model';
import { SyncOperationType, SyncQueueItem } from '../models/sync.model';
import { AuthService } from './auth.service';

const EMPTY_STATE: UserWorkoutState = {
  weeklyGoal: 4,
  routines: [],
  sessions: [],
  metrics: [],
};

@Injectable({ providedIn: 'root' })
export class WorkoutService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private readonly API = '/api/workouts';

  private _state = signal<UserWorkoutState>(EMPTY_STATE);
  private _queue = signal<SyncQueueItem[]>([]);
  private _loading = signal(false);
  private _syncing = signal(false);
  private _isOnline = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  private _lastSyncError = signal<string | null>(null);

  readonly state = this._state.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly syncing = this._syncing.asReadonly();
  readonly isOnline = this._isOnline.asReadonly();
  readonly lastSyncError = this._lastSyncError.asReadonly();

  readonly routines = computed(() => this._state().routines);
  readonly sessions = computed(() => this._state().sessions);
  readonly metrics = computed(() => this._state().metrics);
  readonly weeklyGoal = computed(() => this._state().weeklyGoal);
  readonly pendingCount = computed(() => this._queue().length);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        this._isOnline.set(true);
        void this.flushSyncQueue();
      });
      window.addEventListener('offline', () => {
        this._isOnline.set(false);
      });
    }

    effect(() => {
      const user = this.auth.currentUser();
      if (!user) {
        this._state.set(EMPTY_STATE);
        this._queue.set([]);
        return;
      }

      const cached = this.loadJson<UserWorkoutState>(this.cacheKey(user.id));
      this._state.set(cached ?? { ...EMPTY_STATE, weeklyGoal: user.weeklyGoal ?? 4 });
      this._queue.set(this.loadJson<SyncQueueItem[]>(this.queueKey(user.id)) ?? []);

      if (this._isOnline()) {
        void this.flushAndSync(user.id, user.weeklyGoal ?? 4);
      }
    });
  }

  private async flushAndSync(userId: string, weeklyGoal: number): Promise<void> {
    await this.flushSyncQueue();
    if (this._queue().length === 0) {
      await this.syncFromApi(userId, weeklyGoal);
    }
  }

  async syncFromApi(userId: string, weeklyGoal = 4): Promise<void> {
    if (!this._isOnline()) return;
    this._loading.set(true);
    try {
      const [routines, sessions, metrics] = await Promise.all([
        firstValueFrom(this.http.get<Routine[]>(`${this.API}/routines`)),
        firstValueFrom(this.http.get<WorkoutSession[]>(`${this.API}/sessions`)),
        firstValueFrom(this.http.get<BodyMetric[]>(`${this.API}/metrics`)),
      ]);
      const fresh: UserWorkoutState = { weeklyGoal, routines, sessions, metrics };
      this._state.set(fresh);
      this.saveJson(this.cacheKey(userId), fresh);
    } catch {
      // Mantém cache local se falhar
    } finally {
      this._loading.set(false);
    }
  }

  async flushSyncQueue(): Promise<void> {
    const user = this.auth.currentUser();
    if (!user || !this._isOnline() || this._syncing() || this._queue().length === 0) {
      return;
    }

    this._syncing.set(true);
    this._lastSyncError.set(null);

    const tempIdMap = new Map<string, string>();
    const remaining: SyncQueueItem[] = [];
    let abortedByConnectivity = false;

    for (const item of this._queue()) {
      if (abortedByConnectivity) {
        remaining.push(item);
        continue;
      }

      try {
        await this.executeQueuedItem(item, tempIdMap);
      } catch (err) {
        if (this.isOfflineOrTransientError(err)) {
          abortedByConnectivity = true;
          remaining.push({ ...item, retries: item.retries + 1, lastError: 'Sem conexão com a API' });
        } else if (err instanceof HttpErrorResponse && err.status === 401) {
          abortedByConnectivity = true;
          remaining.push(item);
        } else {
          const msg = err instanceof HttpErrorResponse ? err.error?.error || err.message : 'Erro ao sincronizar';
          this._lastSyncError.set(`Falha ao sincronizar ${item.type}: ${msg}`);
        }
      }
    }

    this.setQueue(user.id, remaining);
    this._syncing.set(false);

    if (remaining.length === 0) {
      await this.syncFromApi(user.id, this._state().weeklyGoal);
    }
  }

  private async executeQueuedItem(
    item: SyncQueueItem,
    tempIdMap: Map<string, string>
  ): Promise<void> {
    switch (item.type) {
      case 'ADD_ROUTINE': {
        const created = await firstValueFrom(
          this.http.post<Routine>(`${this.API}/routines`, item.payload)
        );
        if (item.tempId) {
          tempIdMap.set(item.tempId, created.id);
        }
        break;
      }
      case 'UPDATE_ROUTINE': {
        const { id, routine } = item.payload as { id: string; routine: Omit<Routine, 'id'> };
        const resolvedId = tempIdMap.get(id) ?? id;
        await firstValueFrom(this.http.put<Routine>(`${this.API}/routines/${resolvedId}`, routine));
        break;
      }
      case 'DELETE_ROUTINE': {
        const { id } = item.payload as { id: string };
        const resolvedId = tempIdMap.get(id) ?? id;
        await firstValueFrom(this.http.delete<void>(`${this.API}/routines/${resolvedId}`));
        break;
      }
      case 'SAVE_SESSION': {
        const payload = { ...(item.payload as Record<string, unknown>) };
        const rawRoutineId = payload['routineId'] as string | undefined;
        if (rawRoutineId && tempIdMap.has(rawRoutineId)) {
          payload['routineId'] = tempIdMap.get(rawRoutineId);
        } else if (rawRoutineId?.startsWith('temp_')) {
          payload['routineId'] = null;
        }
        await firstValueFrom(this.http.post<WorkoutSession>(`${this.API}/sessions`, payload));
        break;
      }
      case 'ADD_METRIC': {
        await firstValueFrom(this.http.post<BodyMetric>(`${this.API}/metrics`, item.payload));
        break;
      }
      case 'UPDATE_WEEKLY_GOAL': {
        const { weeklyGoal } = item.payload as { weeklyGoal: number };
        await firstValueFrom(
          this.http.patch<{ weeklyGoal: number }>(`${this.API}/weekly-goal`, { weeklyGoal })
        );
        break;
      }
    }
  }

  async addRoutine(routine: Omit<Routine, 'id'>): Promise<void> {
    if (this._isOnline()) {
      try {
        const created = await firstValueFrom(
          this.http.post<Routine>(`${this.API}/routines`, routine)
        );
        this.patch({ routines: [...this._state().routines, created] });
        return;
      } catch (err) {
        if (!this.isOfflineOrTransientError(err)) throw err;
      }
    }

    const tempId = `temp_${crypto.randomUUID()}`;
    this.patch({ routines: [...this._state().routines, { ...routine, id: tempId }] });
    this.enqueue('ADD_ROUTINE', routine, tempId);
  }

  async updateRoutine(id: string, routine: Omit<Routine, 'id'>): Promise<void> {
    const user = this.auth.currentUser();

    if (id.startsWith('temp_') && user) {
      this.patch({
        routines: this._state().routines.map((r) => (r.id === id ? { ...routine, id } : r)),
      });
      this.setQueue(
        user.id,
        this._queue().map((q) =>
          q.type === 'ADD_ROUTINE' && q.tempId === id ? { ...q, payload: routine } : q
        )
      );
      return;
    }

    if (this._isOnline()) {
      try {
        const updated = await firstValueFrom(
          this.http.put<Routine>(`${this.API}/routines/${id}`, routine)
        );
        this.patch({
          routines: this._state().routines.map((r) => (r.id === id ? updated : r)),
        });
        if (user) {
          this.setQueue(
            user.id,
            this._queue().filter(
              (q) => !(q.type === 'UPDATE_ROUTINE' && (q.payload as { id?: string })?.id === id)
            )
          );
        }
        return;
      } catch (err) {
        if (!this.isOfflineOrTransientError(err)) throw err;
      }
    }

    this.patch({
      routines: this._state().routines.map((r) => (r.id === id ? { ...routine, id } : r)),
    });
    if (user) {
      this.setQueue(
        user.id,
        this._queue().filter(
          (q) => !(q.type === 'UPDATE_ROUTINE' && (q.payload as { id?: string })?.id === id)
        )
      );
    }
    this.enqueue('UPDATE_ROUTINE', { id, routine });
  }

  async deleteRoutine(id: string): Promise<void> {
    const user = this.auth.currentUser();

    if (id.startsWith('temp_') && user) {
      this.patch({ routines: this._state().routines.filter((r) => r.id !== id) });
      this.setQueue(
        user.id,
        this._queue().filter((q) => q.tempId !== id)
      );
      return;
    }

    if (user) {
      this.setQueue(
        user.id,
        this._queue().filter(
          (q) => !(q.type === 'UPDATE_ROUTINE' && (q.payload as { id?: string })?.id === id)
        )
      );
    }

    if (this._isOnline()) {
      try {
        await firstValueFrom(this.http.delete<void>(`${this.API}/routines/${id}`));
        this.patch({ routines: this._state().routines.filter((r) => r.id !== id) });
        return;
      } catch (err) {
        if (!this.isOfflineOrTransientError(err)) throw err;
      }
    }

    this.patch({ routines: this._state().routines.filter((r) => r.id !== id) });
    this.enqueue('DELETE_ROUTINE', { id });
  }

  async saveSession(session: Omit<WorkoutSession, 'id'>): Promise<void> {
    const payload = {
      routineId: session.routineId,
      routineName: session.routineName,
      date: session.date,
      durationMin: session.durationMin,
      exercises: session.exercises,
    };

    if (this._isOnline() && !session.routineId?.startsWith('temp_')) {
      try {
        const saved = await firstValueFrom(
          this.http.post<WorkoutSession>(`${this.API}/sessions`, payload)
        );
        this.patch({ sessions: [saved, ...this._state().sessions] });
        return;
      } catch (err) {
        if (!this.isOfflineOrTransientError(err)) throw err;
      }
    }

    const tempId = `temp_${crypto.randomUUID()}`;
    this.patch({ sessions: [{ ...session, id: tempId }, ...this._state().sessions] });
    this.enqueue('SAVE_SESSION', payload, tempId);
  }

  async addMetric(metric: Omit<BodyMetric, 'id'>): Promise<void> {
    if (this._isOnline()) {
      try {
        const saved = await firstValueFrom(
          this.http.post<BodyMetric>(`${this.API}/metrics`, metric)
        );
        this.patch({ metrics: [saved, ...this._state().metrics] });
        return;
      } catch (err) {
        if (!this.isOfflineOrTransientError(err)) throw err;
      }
    }

    const tempId = `temp_${crypto.randomUUID()}`;
    this.patch({ metrics: [{ ...metric, id: tempId }, ...this._state().metrics] });
    this.enqueue('ADD_METRIC', metric, tempId);
  }

  async updateWeeklyGoal(goal: number): Promise<void> {
    const clamped = Math.min(7, Math.max(1, goal));

    if (this._isOnline()) {
      try {
        const res = await firstValueFrom(
          this.http.patch<{ weeklyGoal: number }>(`${this.API}/weekly-goal`, { weeklyGoal: clamped })
        );
        this.patch({ weeklyGoal: res.weeklyGoal });
        this.auth.updateSessionWeeklyGoal(res.weeklyGoal);
        return;
      } catch (err) {
        if (!this.isOfflineOrTransientError(err)) throw err;
      }
    }

    this.patch({ weeklyGoal: clamped });
    this.auth.updateSessionWeeklyGoal(clamped);
    this.enqueue('UPDATE_WEEKLY_GOAL', { weeklyGoal: clamped }, undefined, true);
  }

  calculateEpley1RM(weight: number, reps: number, rir = 0): number {
    if (weight <= 0 || reps <= 0) return 0;
    const effectiveReps = reps + Math.max(0, rir);
    return +(weight * (1 + effectiveReps / 30)).toFixed(2);
  }

  suggestProgression(exercise: RoutineExercise): EpleySuggestion | null {
    const last = this.getLastPerformance(exercise.name);
    if (!last) return null;

    const e1rm = this.calculateEpley1RM(last.weight, last.reps, last.rir);
    const inc = exercise.increment;

    if (
      (last.reps >= exercise.repMax && last.rir >= exercise.targetRir) ||
      last.rir >= exercise.targetRir + 2
    ) {
      const targetEffective = exercise.repMin + exercise.targetRir;
      const rawTarget = e1rm / (1 + targetEffective / 30);
      const maxSafe = last.weight * 1.05;
      const cappedBySafety = rawTarget > maxSafe;
      const bounded = cappedBySafety ? maxSafe : Math.max(rawTarget, last.weight + inc);
      const suggestedWeight = Math.max(inc, Math.round(bounded / inc) * inc);

      return {
        lastWeight: last.weight,
        lastReps: last.reps,
        lastRir: last.rir,
        estimated1RM: e1rm,
        suggestedWeight,
        suggestedReps: exercise.repMin,
        cappedBySafety,
        actionLabel: cappedBySafety ? 'Subir carga (Teto +5%)' : 'Subir carga',
        explanation: `Última: ${last.weight} kg × ${last.reps} (RIR ${last.rir}) → 1RM ${e1rm} kg → Inverso ${rawTarget.toFixed(1)} kg (arredondado para ±${inc} kg).`,
      };
    }

    if (last.reps >= exercise.repMin) {
      return {
        lastWeight: last.weight,
        lastReps: last.reps,
        lastRir: last.rir,
        estimated1RM: e1rm,
        suggestedWeight: last.weight,
        suggestedReps: Math.min(exercise.repMax, last.reps + 1),
        cappedBySafety: false,
        actionLabel: '+1 repetição',
        explanation: `Mantenha ${last.weight} kg e busque +1 repetição mantendo RIR ${exercise.targetRir}.`,
      };
    }

    return {
      lastWeight: last.weight,
      lastReps: last.reps,
      lastRir: last.rir,
      estimated1RM: e1rm,
      suggestedWeight: last.weight,
      suggestedReps: exercise.repMin,
      cappedBySafety: false,
      actionLabel: 'Consolidar carga',
      explanation: `Abaixo da base (${exercise.repMin} reps). Repita ${last.weight} kg consolidando a técnica.`,
    };
  }

  getLastPerformance(exerciseName: string): { weight: number; reps: number; rir: number } | null {
    const sorted = [...this._state().sessions].sort((a, b) => b.date.localeCompare(a.date));
    for (const s of sorted) {
      const ex = s.exercises.find((e) => e.name.toLowerCase() === exerciseName.toLowerCase());
      if (!ex) continue;
      const workSets = ex.sets.filter((st) => st.type !== 'W' && st.completed && st.weight > 0);
      if (workSets.length) {
        const best = workSets.reduce((a, b) =>
          this.calculateEpley1RM(b.weight, b.reps, b.rir) >
          this.calculateEpley1RM(a.weight, a.reps, a.rir)
            ? b
            : a
        );
        return { weight: best.weight, reps: best.reps, rir: best.rir };
      }
    }
    return null;
  }

  async generateSmartRoutines(cfg: {
    goal: 'hypertrophy' | 'strength' | 'conditioning';
    level: 'beginner' | 'intermediate' | 'advanced';
    days: number;
    restrictions: string[];
  }): Promise<void> {
    const repRange =
      cfg.goal === 'strength' ? [4, 6] : cfg.goal === 'hypertrophy' ? [8, 12] : [12, 16];
    const sets = cfg.level === 'beginner' ? 3 : 4;
    const noShoulder = cfg.restrictions.includes('ombro');
    const noKnee = cfg.restrictions.includes('joelho');
    const noLowerBack = cfg.restrictions.includes('lombar');

    const makeEx = (name: string, muscleGroup: string, inc: LoadIncrement): RoutineExercise => ({
      id: crypto.randomUUID(),
      name,
      muscleGroup,
      targetSets: sets,
      repMin: repRange[0],
      repMax: repRange[1],
      targetRir: cfg.goal === 'strength' ? 2 : 1,
      increment: inc,
      restSeconds: cfg.goal === 'strength' ? 150 : 90,
    });

    const blueprints: Omit<Routine, 'id'>[] =
      cfg.days <= 3
        ? [
            {
              name: 'Treino A - Empurrar (Push)',
              splitTag: 'PPL',
              exercises: [
                makeEx(noShoulder ? 'Supino Máquina Convergente' : 'Supino Reto com Barra', 'Peito', 2),
                makeEx('Supino Inclinado com Halteres', 'Peito', 2),
                makeEx(noShoulder ? 'Elevação Lateral no Cabo' : 'Desenvolvimento Halteres', 'Ombro', 1),
                makeEx('Tríceps Corda na Polia', 'Tríceps', 2.5),
              ],
            },
            {
              name: 'Treino B - Puxar (Pull)',
              splitTag: 'PPL',
              exercises: [
                makeEx('Puxada Frontal Aberta', 'Costas', 2.5),
                makeEx(noLowerBack ? 'Remada Apoiada no Peito' : 'Remada Curvada', 'Costas', 2.5),
                makeEx('Face Pull na Polia', 'Posterior Ombro', 2.5),
                makeEx('Rosca Direta Barra W', 'Bíceps', 2),
              ],
            },
            {
              name: 'Treino C - Pernas (Legs)',
              splitTag: 'PPL',
              exercises: [
                makeEx(noKnee ? 'Cadeira Flexora + Glúteo Máquina' : 'Agachamento no Smith', 'Quadríceps', 5),
                makeEx(noLowerBack ? 'Leg Press 45°' : 'Stiff com Halteres', 'Posterior', 5),
                makeEx('Cadeira Extensora', 'Quadríceps', 5),
                makeEx('Panturrilha em Pé', 'Panturrilha', 5),
              ],
            },
          ]
        : [
            {
              name: 'Upper A - Força Superior',
              splitTag: 'Upper/Lower',
              exercises: [
                makeEx(noShoulder ? 'Supino Máquina' : 'Supino Reto com Barra', 'Peito', 2),
                makeEx(noLowerBack ? 'Remada Máquina' : 'Remada Curvada', 'Costas', 2.5),
                makeEx('Elevação Lateral Halteres', 'Ombro', 1),
                makeEx('Rosca Alternada', 'Bíceps', 2),
              ],
            },
            {
              name: 'Lower A - Inferiores',
              splitTag: 'Upper/Lower',
              exercises: [
                makeEx(noKnee ? 'Elevação Pélvica' : 'Agachamento no Smith', 'Pernas', 5),
                makeEx('Mesa Flexora', 'Posterior', 5),
                makeEx('Leg Press 45°', 'Quadríceps', 5),
                makeEx('Prancha Abdominal', 'Core', 1),
              ],
            },
          ];

    for (const bp of blueprints) {
      await this.addRoutine(bp);
    }
  }

  async exportCSV(): Promise<void> {
    let blob: Blob;
    if (this._isOnline() && this._queue().length === 0) {
      try {
        blob = await firstValueFrom(this.http.get(`${this.API}/export/csv`, { responseType: 'blob' }));
      } catch {
        blob = this.buildLocalCsvBlob();
      }
    } else {
      blob = this.buildLocalCsvBlob();
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voltfit-treinos-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async resetDemo(): Promise<void> {
    const user = this.auth.currentUser();
    if (user) await this.flushAndSync(user.id, user.weeklyGoal ?? 4);
  }

  clearAll(): void {
    const user = this.auth.currentUser();
    if (user) {
      localStorage.removeItem(this.cacheKey(user.id));
      localStorage.removeItem(this.queueKey(user.id));
    }
    this._queue.set([]);
    this._state.set(EMPTY_STATE);
  }

  private enqueue<T>(
    type: SyncOperationType,
    payload: T,
    tempId?: string,
    replaceSameType = false
  ): void {
    const user = this.auth.currentUser();
    if (!user) return;

    const item: SyncQueueItem<T> = {
      id: crypto.randomUUID(),
      userId: user.id,
      type,
      payload,
      tempId,
      createdAt: new Date().toISOString(),
      retries: 0,
    };

    const base = replaceSameType
      ? this._queue().filter((q) => q.type !== type)
      : this._queue();
    this.setQueue(user.id, [...base, item]);
  }

  private setQueue(userId: string, queue: SyncQueueItem[]): void {
    this._queue.set(queue);
    this.saveJson(this.queueKey(userId), queue);
  }

  private isOfflineOrTransientError(err: unknown): boolean {
    if (!navigator.onLine) return true;
    return err instanceof HttpErrorResponse && (err.status === 0 || err.status >= 502);
  }

  private buildLocalCsvBlob(): Blob {
    const header = 'Data,Ficha,Exercicio,Serie,Tipo,Carga_kg,Reps,RIR,1RM_Epley\n';
    const rows = this._state().sessions.flatMap((s) =>
      s.exercises.flatMap((ex) =>
        ex.sets.map((st, idx) =>
          [
            s.date,
            `"${s.routineName}"`,
            `"${ex.name}"`,
            idx + 1,
            st.type,
            st.weight,
            st.reps,
            st.rir,
            this.calculateEpley1RM(st.weight, st.reps, st.rir),
          ].join(',')
        )
      )
    );
    return new Blob([header + rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  }

  private patch(partial: Partial<UserWorkoutState>): void {
    const next = { ...this._state(), ...partial };
    this._state.set(next);
    const user = this.auth.currentUser();
    if (user) this.saveJson(this.cacheKey(user.id), next);
  }

  private cacheKey(userId: string): string {
    return `voltfit_cache_${userId}_v2`;
  }

  private queueKey(userId: string): string {
    return `voltfit_sync_queue_${userId}_v1`;
  }

  private saveJson(key: string, data: unknown): void {
    localStorage.setItem(key, JSON.stringify(data));
  }

  private loadJson<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}