import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { WorkoutService } from '../../core/services/workout.service';

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div class="stack">
      <header class="page-head animate-in">
        <div>
          <span class="eyebrow">Consistência</span>
          <h1>Agenda &amp; Histórico</h1>
        </div>
        <span class="badge badge-lime mono">{{ trainedCountInMonth() }} dias no mês</span>
      </header>

      <!-- Interactive Month Calendar -->
      <section class="card animate-in delay-1">
        <div class="cal-head">
          <button class="btn btn-ghost btn-icon" (click)="shiftMonth(-1)" aria-label="Mês anterior">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <strong class="month-label">{{ monthLabel() }}</strong>
          <button class="btn btn-ghost btn-icon" (click)="shiftMonth(1)" aria-label="Próximo mês">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        <div class="weekdays">
          @for (w of ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']; track $index) {
            <span>{{ w }}</span>
          }
        </div>

        <div class="cal-grid">
          @for (pad of leadingPads(); track $index) {
            <div class="day empty"></div>
          }
          @for (day of days(); track day.iso) {
            <button
              type="button"
              class="day mono"
              [class.trained]="day.trained"
              [class.today]="day.isToday"
              [class.selected]="selectedDate() === day.iso"
              (click)="toggleDate(day.iso)">
              <span>{{ day.num }}</span>
              @if (day.trained) {
                <i class="dot"></i>
              }
            </button>
          }
        </div>

        @if (selectedDate()) {
          <div class="filter-bar">
            <span class="small muted">Filtrando dia <strong class="mono">{{ selectedDate() }}</strong></span>
            <button class="btn btn-ghost btn-sm" (click)="selectedDate.set(null)">Ver todos</button>
          </div>
        }
      </section>

      <!-- Session History Cards -->
      <section class="card animate-in delay-2">
        <div class="row-between" style="margin-bottom: 12px">
          <h3>{{ selectedDate() ? 'Treinos do Dia' : 'Histórico Recente' }}</h3>
          <span class="eyebrow mono">{{ filteredSessions().length }} registros</span>
        </div>

        <div class="session-list">
          @for (s of filteredSessions(); track s.id) {
            <article class="session-card" (click)="toggleExpand(s.id)">
              <div class="row-between">
                <div>
                  <strong>{{ s.routineName }}</strong>
                  <div class="muted small mono">{{ s.date }} • {{ s.durationMin }} min • {{ s.exercises.length }} exerc.</div>
                </div>
                <span class="badge badge-lime mono">{{ s.totalVolume | number:'1.0-0' }} kg</span>
              </div>

              @if (expandedId() === s.id) {
                <div class="session-details animate-in">
                  @for (ex of s.exercises; track ex.exerciseId) {
                    <div class="ex-line">
                      <span>{{ ex.name }}</span>
                      <span class="mono muted">{{ ex.sets.length }} séries</span>
                    </div>
                  }
                </div>
              }
            </article>
          } @empty {
            <p class="muted small empty-txt">Nenhum treino registrado neste período.</p>
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .stack { display: flex; flex-direction: column; gap: 16px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; }
    .page-head h1 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.04em; margin-top: 2px; }
    .cal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .month-label { text-transform: capitalize; font-size: 0.96rem; font-weight: 800; letter-spacing: -0.02em; }
    .weekdays {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
      margin-bottom: 8px;
      text-align: center;
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--muted);
    }
    .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
    .day {
      position: relative;
      aspect-ratio: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      border-radius: 11px;
      background: var(--bg-elevated);
      border: 1px solid transparent;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--muted);
      cursor: pointer;
      transition: transform 0.12s ease, border-color 0.16s ease, background 0.16s ease;
    }
    .day.empty { background: transparent; cursor: default; }
    .day:not(.empty):hover { border-color: var(--border-strong); color: var(--text); }
    .day.trained {
      background: var(--lime-dim);
      border-color: var(--lime-border);
      color: var(--lime);
      font-weight: 800;
    }
    .day.today { box-shadow: inset 0 0 0 1.5px var(--text); color: var(--text); }
    .day.selected {
      background: var(--lime);
      color: #070709;
      box-shadow: 0 0 16px rgba(184, 255, 0, 0.35);
    }
    .day .dot { width: 4px; height: 4px; border-radius: 50%; background: var(--lime); }
    .day.selected .dot { background: #070709; }
    .filter-bar {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .row-between { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .session-list { display: flex; flex-direction: column; gap: 10px; }
    .session-card {
      padding: 13px 14px;
      border-radius: 14px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      cursor: pointer;
      transition: border-color 0.18s ease;
    }
    .session-card:hover { border-color: var(--border-strong); }
    .session-card strong { font-size: 0.9rem; display: block; margin-bottom: 2px; }
    .session-details {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .ex-line { display: flex; justify-content: space-between; font-size: 0.78rem; color: var(--text-soft); }
    .empty-txt { text-align: center; padding: 14px 0; }
  `],
})
export class ScheduleComponent {
  ws = inject(WorkoutService);

  monthCursor = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  selectedDate = signal<string | null>(null);
  expandedId = signal<string | null>(null);

  monthLabel = computed(() =>
    this.monthCursor().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
  );

  leadingPads = computed(() => Array.from({ length: this.monthCursor().getDay() }));

  days = computed(() => {
    const cur = this.monthCursor();
    const year = cur.getFullYear();
    const month = cur.getMonth();
    const total = new Date(year, month + 1, 0).getDate();
    const trainedDates = new Set(this.ws.sessions().map((s) => s.date));
    const todayIso = new Date().toISOString().slice(0, 10);

    return Array.from({ length: total }, (_, i) => {
      const iso = new Date(year, month, i + 1).toISOString().slice(0, 10);
      return { num: i + 1, iso, trained: trainedDates.has(iso), isToday: iso === todayIso };
    });
  });

  trainedCountInMonth = computed(() => this.days().filter((d) => d.trained).length);

  filteredSessions = computed(() => {
    const sel = this.selectedDate();
    return sel ? this.ws.sessions().filter((s) => s.date === sel) : this.ws.sessions();
  });

  shiftMonth(delta: number): void {
    const cur = this.monthCursor();
    this.monthCursor.set(new Date(cur.getFullYear(), cur.getMonth() + delta, 1));
    this.selectedDate.set(null);
  }

  toggleDate(iso: string): void {
    this.selectedDate.set(this.selectedDate() === iso ? null : iso);
  }

  toggleExpand(id: string): void {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }
}
