import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WorkoutService } from '../../core/services/workout.service';

@Component({
  selector: 'app-progress',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  template: `
    <div class="stack">
      <header class="page-head animate-in">
        <div>
          <span class="eyebrow">Analytics</span>
          <h1>Evolução &amp; Métricas</h1>
        </div>
        <span class="badge badge-lime">Fórmula Epley</span>
      </header>

      <!-- KPI Bento Row -->
      <section class="kpi-grid animate-in delay-1">
        <div class="card kpi-card">
          <span class="eyebrow">Melhor 1RM</span>
          <strong class="mono lime-txt">{{ best1RM() | number:'1.1-1' }} kg</strong>
          <small class="muted">{{ activeExercise() || 'Sem dados' }}</small>
        </div>
        <div class="card kpi-card">
          <span class="eyebrow">Peso Atual</span>
          <strong class="mono">{{ latestWeight() ? (latestWeight() + ' kg') : '—' }}</strong>
          <small class="muted">{{ weightDeltaLabel() }}</small>
        </div>
      </section>

      <!-- Epley 1RM Area Chart -->
      <section class="card animate-in delay-2">
        <div class="row-between" style="margin-bottom: 12px">
          <div>
            <span class="eyebrow">Força Estimada</span>
            <h3>Curva de 1RM (Epley)</h3>
          </div>
        </div>

        <select class="select" [ngModel]="activeExercise()" (ngModelChange)="selectExercise($event)">
          @for (name of exerciseNames(); track name) {
            <option [value]="name">{{ name }}</option>
          } @empty {
            <option value="">Registre treinos para ver o gráfico</option>
          }
        </select>

        @if (chartPoints().length > 0) {
          @if (focusedPoint(); as fp) {
            <div class="tooltip-pill">
              <span class="muted mono">{{ fp.date }}</span>
              <strong class="mono lime-txt">{{ fp.value | number:'1.1-1' }} kg (1RM)</strong>
            </div>
          }

          <svg viewBox="0 0 320 150" class="chart-svg">
            <defs>
              <linearGradient id="voltGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#b8ff00" stop-opacity="0.34" />
                <stop offset="100%" stop-color="#b8ff00" stop-opacity="0.0" />
              </linearGradient>
            </defs>

            <!-- Grid lines -->
            <line x1="16" y1="25" x2="304" y2="25" class="grid-line" />
            <line x1="16" y1="75" x2="304" y2="75" class="grid-line" />
            <line x1="16" y1="125" x2="304" y2="125" class="grid-line" />

            <!-- Gradient Area -->
            <polygon [attr.points]="areaPolygon()" fill="url(#voltGrad)" />

            <!-- Line -->
            <polyline [attr.points]="polyline()" fill="none" stroke="#b8ff00" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />

            <!-- Interactive Nodes -->
            @for (pt of chartPoints(); track pt.date; let idx = $index) {
              <circle
                [attr.cx]="pt.x"
                [attr.cy]="pt.y"
                [attr.r]="activePointIdx() === idx ? 6 : 4"
                class="chart-node"
                (click)="activePointIdx.set(idx)" />
            }
          </svg>
        } @else {
          <p class="muted small empty-txt">Conclua treinos com carga para plotar a curva de força.</p>
        }
      </section>

      <!-- Weekly Volume Bars -->
      <section class="card animate-in delay-2">
        <div class="row-between" style="margin-bottom: 12px">
          <div>
            <span class="eyebrow">Carga de Trabalho</span>
            <h3>Volume das Últimas Sessões</h3>
          </div>
          <span class="small muted mono">kg totais</span>
        </div>

        @if (volumeBars().length > 0) {
          <div class="bars-wrap">
            @for (bar of volumeBars(); track bar.id) {
              <div class="bar-col">
                <span class="bar-val mono">{{ bar.shortVol }}</span>
                <div class="bar-track">
                  <div class="bar-fill" [style.height.%]="bar.pct"></div>
                </div>
                <span class="bar-date mono">{{ bar.label }}</span>
              </div>
            }
          </div>
        } @else {
          <p class="muted small empty-txt">Sem sessões registradas ainda.</p>
        }
      </section>

      <!-- Body Metrics -->
      <section class="card stack-sm animate-in delay-3">
        <div>
          <span class="eyebrow">Biometria</span>
          <h3>Peso &amp; Medidas Corporais</h3>
        </div>

        <div class="grid-3">
          <input class="input mono" type="number" step="0.1" [(ngModel)]="weightKg" placeholder="Peso kg" />
          <input class="input mono" type="number" step="0.1" [(ngModel)]="waistCm" placeholder="Cint. cm" />
          <input class="input mono" type="number" step="0.1" [(ngModel)]="armCm" placeholder="Braço cm" />
        </div>
        <button class="btn btn-lime btn-sm" (click)="saveMetric()" [disabled]="!weightKg">
          Registrar Medida
        </button>

        <div class="metric-list">
          @for (m of ws.metrics(); track m.id) {
            <div class="metric-row">
              <span class="muted mono">{{ m.date }}</span>
              <strong class="mono">{{ m.weightKg }} kg</strong>
              <span class="muted mono small">Cint {{ m.waistCm || '—' }} • Braço {{ m.armCm || '—' }}</span>
            </div>
          } @empty {
            <p class="muted small empty-txt">Nenhuma medida registrada.</p>
          }
        </div>
      </section>
    </div>
  `,
  styles: [`
    .stack { display: flex; flex-direction: column; gap: 16px; }
    .stack-sm { display: flex; flex-direction: column; gap: 11px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; }
    .page-head h1 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.04em; margin-top: 2px; }
    .row-between { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .kpi-card { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; }
    .kpi-card strong { font-size: 1.35rem; font-weight: 800; }
    .kpi-card small { font-size: 0.72rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .lime-txt { color: var(--lime); }
    .tooltip-pill {
      margin-top: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      border-radius: 10px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      font-size: 0.78rem;
    }
    .chart-svg {
      width: 100%;
      height: 158px;
      margin-top: 10px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      border-radius: 14px;
    }
    .grid-line { stroke: rgba(255, 255, 255, 0.06); stroke-dasharray: 4 4; }
    .chart-node {
      fill: #070709;
      stroke: var(--lime);
      stroke-width: 2.5;
      cursor: pointer;
      transition: r 0.16s ease;
    }
    .bars-wrap {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(40px, 1fr));
      gap: 8px;
      align-items: end;
      height: 130px;
      padding-top: 12px;
    }
    .bar-col { display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; }
    .bar-val { font-size: 0.65rem; color: var(--muted); }
    .bar-track {
      flex: 1;
      width: 100%;
      max-width: 34px;
      background: var(--bg-elevated);
      border-radius: 8px;
      display: flex;
      align-items: flex-end;
      overflow: hidden;
    }
    .bar-fill {
      width: 100%;
      background: linear-gradient(180deg, var(--lime) 0%, rgba(184, 255, 0, 0.35) 100%);
      border-radius: 8px;
      min-height: 6px;
      transition: height 0.45s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .bar-date { font-size: 0.66rem; color: var(--muted); }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .metric-list { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }
    .metric-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8rem;
      padding: 10px 12px;
      border-radius: 11px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
    }
    .empty-txt { text-align: center; padding: 14px 0; }
  `],
})
export class ProgressComponent {
  ws = inject(WorkoutService);

  weightKg?: number;
  waistCm?: number;
  armCm?: number;

  private chosenEx = signal<string>('');
  activePointIdx = signal<number | null>(null);

  exerciseNames = computed(() => {
    const names = new Set<string>();
    this.ws.sessions().forEach((s) => s.exercises.forEach((e) => names.add(e.name)));
    return [...names];
  });

  activeExercise = computed(() => {
    const chosen = this.chosenEx();
    const list = this.exerciseNames();
    return chosen && list.includes(chosen) ? chosen : list[0] || '';
  });

  chartPoints = computed(() => {
    const target = this.activeExercise();
    if (!target) return [];
    const pts = [...this.ws.sessions()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((s) => {
        const ex = s.exercises.find((e) => e.name === target);
        if (!ex || !ex.sets.length) return null;
        const max1rm = Math.max(
          ...ex.sets.map((st) => this.ws.calculateEpley1RM(st.weight, st.reps, st.rir))
        );
        return max1rm > 0 ? { date: s.date, value: max1rm } : null;
      })
      .filter((x): x is { date: string; value: number } => x !== null);

    if (!pts.length) return [];
    const maxV = Math.max(...pts.map((p) => p.value), 1);
    const minV = Math.min(...pts.map((p) => p.value), 0);
    const range = Math.max(1, maxV - minV);

    return pts.map((p, idx) => ({
      ...p,
      x: pts.length === 1 ? 160 : 22 + (idx * 276) / (pts.length - 1),
      y: 122 - ((p.value - minV) / range) * 90,
    }));
  });

  best1RM = computed(() => {
    const pts = this.chartPoints();
    return pts.length ? Math.max(...pts.map((p) => p.value)) : 0;
  });

  focusedPoint = computed(() => {
    const pts = this.chartPoints();
    if (!pts.length) return null;
    const idx = this.activePointIdx();
    return idx !== null && pts[idx] ? pts[idx] : pts[pts.length - 1];
  });

  polyline = computed(() => this.chartPoints().map((p) => `${p.x},${p.y}`).join(' '));

  areaPolygon = computed(() => {
    const pts = this.chartPoints();
    if (!pts.length) return '';
    const first = pts[0];
    const last = pts[pts.length - 1];
    return `${first.x},138 ${this.polyline()} ${last.x},138`;
  });

  volumeBars = computed(() => {
    const recent = [...this.ws.sessions()].slice(0, 6).reverse();
    const maxVol = Math.max(...recent.map((s) => s.totalVolume), 1);
    return recent.map((s) => ({
      id: s.id,
      pct: Math.max(10, Math.round((s.totalVolume / maxVol) * 100)),
      shortVol: s.totalVolume >= 1000 ? `${(s.totalVolume / 1000).toFixed(1)}t` : `${s.totalVolume}`,
      label: s.date.slice(5),
    }));
  });

  latestWeight = computed(() => this.ws.metrics()[0]?.weightKg ?? null);

  weightDeltaLabel = computed(() => {
    const list = this.ws.metrics();
    if (list.length < 2) return 'Registre 2+ pesagens';
    const diff = +(list[0].weightKg - list[1].weightKg).toFixed(1);
    return diff === 0 ? 'Estável vs. anterior' : `${diff > 0 ? '+' : ''}${diff} kg vs. anterior`;
  });

  selectExercise(name: string): void {
    this.chosenEx.set(name);
    this.activePointIdx.set(null);
  }

  async saveMetric(): Promise<void> {
    if (!this.weightKg) return;
    await this.ws.addMetric({
      date: new Date().toISOString().slice(0, 10),
      weightKg: this.weightKg,
      waistCm: this.waistCm,
      armCm: this.armCm,
    });
    this.weightKg = this.waistCm = this.armCm = undefined;
  }
}
