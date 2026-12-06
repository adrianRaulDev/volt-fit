import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { WorkoutService } from '../../core/services/workout.service';

@Component({
  selector: 'app-today',
  standalone: true,
  imports: [RouterLink, DecimalPipe],
  template: `
    <div class="stack">
      <!-- Greeting Header -->
      <section class="greet-row animate-in">
        <div>
          <span class="eyebrow">{{ todayLabel() }}</span>
          <h1>{{ greeting() }}, {{ firstName() }}</h1>
        </div>
        <span class="badge badge-lime">
          <span class="live-dot"></span>
          {{ auth.currentUser()?.goal || 'Performance' }}
        </span>
      </section>

      <!-- Hero Bento Card: Circular Ring + Weekly KPIs -->
      <section class="card card-accent hero-bento animate-in delay-1">
        <div class="hero-top">
          <div class="ring-wrap">
            <svg viewBox="0 0 120 120" class="ring-svg">
              <circle cx="60" cy="60" r="48" class="ring-bg" />
              <circle
                cx="60"
                cy="60"
                r="48"
                class="ring-fg"
                [attr.stroke-dasharray]="ringCircumference"
                [attr.stroke-dashoffset]="ringOffset()" />
            </svg>
            <div class="ring-center">
              <strong class="mono">{{ sessionsThisWeek() }}<span>/{{ ws.weeklyGoal() }}</span></strong>
              <small>treinos</small>
            </div>
          </div>

          <div class="hero-stats">
            <span class="eyebrow">Meta da Semana</span>
            <h2>{{ progressPct() }}% concluído</h2>
            <p class="muted small">
              @if (sessionsThisWeek() >= ws.weeklyGoal()) {
                Meta semanal batida! Continue mantendo a consistência.
              } @else {
                Faltam {{ ws.weeklyGoal() - sessionsThisWeek() }} treino(s) para fechar sua meta.
              }
            </p>
            <div class="mini-kpis">
              <div class="kpi-pill">
                <span class="muted">Volume 7d</span>
                <strong class="mono">{{ weeklyVolume() | number:'1.0-0' }} kg</strong>
              </div>
              <div class="kpi-pill">
                <span class="muted">Total</span>
                <strong class="mono">{{ ws.sessions().length }} sessões</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- 7-Day Activity Strip -->
        <div class="week-strip">
          @for (d of last7Days(); track d.iso) {
            <div class="strip-day" [class.done]="d.trained" [class.today]="d.isToday">
              <span class="strip-letter">{{ d.letter }}</span>
              <span class="strip-dot"></span>
              <span class="strip-num mono">{{ d.dayNum }}</span>
            </div>
          }
        </div>
      </section>

      <!-- Featured Next Workout CTA -->
      @if (recommendedRoutine(); as rec) {
        <section class="card featured-card animate-in delay-2">
          <div class="row-between">
            <span class="badge badge-lime">Sugestão de Hoje</span>
            <span class="eyebrow">{{ rec.splitTag }}</span>
          </div>
          <h3>{{ rec.name }}</h3>
          <div class="muscle-pills">
            @for (m of uniqueMuscles(rec); track m) {
              <span class="m-pill">{{ m }}</span>
            }
          </div>
          <div class="featured-foot">
            <span class="muted small mono">{{ rec.exercises.length }} exercícios • ~{{ rec.exercises.length * 12 }} min</span>
            <a [routerLink]="['/app/treinos']" [queryParams]="{ start: rec.id }" class="btn btn-lime btn-sm">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
              Começar Agora
            </a>
          </div>
        </section>
      }

      <!-- Quick Access Routines -->
      <section class="card animate-in delay-3">
        <div class="row-between" style="margin-bottom: 12px">
          <div>
            <span class="eyebrow">Biblioteca</span>
            <h3>Suas Fichas</h3>
          </div>
          <a routerLink="/app/treinos" class="btn btn-ghost btn-sm">Gerenciar</a>
        </div>

        <div class="routine-list">
          @for (rt of ws.routines(); track rt.id) {
            <div class="routine-row">
              <div class="rt-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="m6.5 6.5 11 11M21 21l-1-1M3 3l1 1m14 14 2-2m-16-8 2-2m6-2 4 4m-10 4 4 4" />
                </svg>
              </div>
              <div class="rt-info">
                <strong>{{ rt.name }}</strong>
                <span class="muted small">{{ rt.exercises.length }} exercícios • {{ rt.splitTag }}</span>
              </div>
              <a [routerLink]="['/app/treinos']" [queryParams]="{ start: rt.id }" class="btn btn-ghost btn-sm play-btn">
                Iniciar
              </a>
            </div>
          } @empty {
            <div class="empty-box">
              <p class="muted small">Você ainda não tem fichas salvas.</p>
              <a routerLink="/app/treinos" class="btn btn-lime btn-sm">Montar ou Gerar Ficha</a>
            </div>
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .stack { display: flex; flex-direction: column; gap: 16px; }
    .greet-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; }
    .greet-row h1 { font-size: 1.55rem; font-weight: 800; letter-spacing: -0.04em; margin-top: 2px; }
    .hero-bento { display: flex; flex-direction: column; gap: 18px; }
    .hero-top { display: flex; align-items: center; gap: 18px; }
    .ring-wrap { position: relative; width: 108px; height: 108px; flex-shrink: 0; }
    .ring-svg { width: 100%; height: 100%; transform: rotate(-90deg); }
    .ring-bg { fill: none; stroke: rgba(255, 255, 255, 0.08); stroke-width: 10; }
    .ring-fg {
      fill: none;
      stroke: var(--lime);
      stroke-width: 10;
      stroke-linecap: round;
      filter: drop-shadow(0 0 8px rgba(184, 255, 0, 0.45));
      transition: stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .ring-center {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      line-height: 1.1;
    }
    .ring-center strong { font-size: 1.45rem; font-weight: 800; }
    .ring-center strong span { color: var(--muted); font-size: 0.9rem; font-weight: 600; }
    .ring-center small { color: var(--muted); font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.08em; }
    .hero-stats { flex: 1; display: flex; flex-direction: column; gap: 5px; }
    .hero-stats h2 { font-size: 1.25rem; font-weight: 800; letter-spacing: -0.03em; }
    .mini-kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
    .kpi-pill {
      background: rgba(7, 7, 9, 0.55);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 7px 9px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .kpi-pill span { font-size: 0.66rem; text-transform: uppercase; letter-spacing: 0.06em; }
    .kpi-pill strong { font-size: 0.82rem; color: var(--text); }
    .week-strip {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 6px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }
    .strip-day {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      padding: 8px 4px;
      border-radius: 12px;
      background: rgba(7, 7, 9, 0.45);
      border: 1px solid transparent;
    }
    .strip-day.today { border-color: var(--border-strong); }
    .strip-day.done {
      background: var(--lime-dim);
      border-color: var(--lime-border);
    }
    .strip-letter { font-size: 0.65rem; font-weight: 700; color: var(--muted); text-transform: uppercase; }
    .strip-dot { width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, 0.14); }
    .strip-day.done .strip-dot { background: var(--lime); box-shadow: 0 0 8px var(--lime); }
    .strip-num { font-size: 0.72rem; font-weight: 700; color: var(--text-soft); }
    .strip-day.done .strip-num { color: var(--lime); }
    .row-between { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .featured-card { display: flex; flex-direction: column; gap: 12px; }
    .featured-card h3 { font-size: 1.15rem; font-weight: 800; letter-spacing: -0.02em; }
    .muscle-pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .m-pill {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--surface-2);
      color: var(--text-soft);
      border: 1px solid var(--border);
    }
    .featured-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 10px;
      border-top: 1px solid var(--border);
    }
    .routine-list { display: flex; flex-direction: column; gap: 10px; }
    .routine-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 12px;
      border-radius: 14px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      transition: border-color 0.18s ease;
    }
    .routine-row:hover { border-color: var(--border-strong); }
    .rt-icon {
      width: 38px;
      height: 38px;
      border-radius: 11px;
      background: var(--lime-dim);
      color: var(--lime);
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .rt-info { flex: 1; min-width: 0; }
    .rt-info strong { display: block; font-size: 0.88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .play-btn:hover { border-color: var(--lime); color: var(--lime); }
    .empty-box {
      padding: 18px 12px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      text-align: center;
    }
  `],
})
export class TodayComponent {
  auth = inject(AuthService);
  ws = inject(WorkoutService);

  readonly ringCircumference = 2 * Math.PI * 48;

  firstName = computed(() => this.auth.currentUser()?.name?.split(' ')?.[0] || 'Atleta');

  greeting = computed(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Bom dia';
    if (h < 18) return 'Boa tarde';
    return 'Boa noite';
  });

  todayLabel = computed(() =>
    new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short' })
  );

  private weekAgoIso(): string {
    const dt = new Date();
    dt.setDate(dt.getDate() - 6);
    return dt.toISOString().slice(0, 10);
  }

  sessionsThisWeek = computed(
    () => this.ws.sessions().filter((s) => s.date >= this.weekAgoIso()).length
  );

  weeklyVolume = computed(() =>
    this.ws
      .sessions()
      .filter((s) => s.date >= this.weekAgoIso())
      .reduce((acc, s) => acc + s.totalVolume, 0)
  );

  progressPct = computed(() =>
    Math.min(100, Math.round((this.sessionsThisWeek() / Math.max(1, this.ws.weeklyGoal())) * 100))
  );

  ringOffset = computed(() => this.ringCircumference * (1 - this.progressPct() / 100));

  last7Days = computed(() => {
    const letters = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const trained = new Set(this.ws.sessions().map((s) => s.date));
    const todayIso = new Date().toISOString().slice(0, 10);

    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date();
      dt.setDate(dt.getDate() - (6 - i));
      const iso = dt.toISOString().slice(0, 10);
      return {
        iso,
        letter: letters[dt.getDay()],
        dayNum: dt.getDate(),
        trained: trained.has(iso),
        isToday: iso === todayIso,
      };
    });
  });

  recommendedRoutine = computed(() => {
    const list = this.ws.routines();
    if (!list.length) return null;
    const lastSession = this.ws.sessions()[0];
    if (!lastSession) return list[0];
    const idx = list.findIndex((r) => r.id === lastSession.routineId);
    return idx >= 0 ? list[(idx + 1) % list.length] : list[0];
  });

  uniqueMuscles(rt: { exercises: { muscleGroup: string }[] }): string[] {
    return [...new Set(rt.exercises.map((e) => e.muscleGroup).filter(Boolean))].slice(0, 4);
  }
}
