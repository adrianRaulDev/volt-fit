import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { WorkoutService } from '../../core/services/workout.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="stack">
      <header class="page-head animate-in">
        <div>
          <span class="eyebrow">Preferências</span>
          <h1>Ajustes &amp; Conta</h1>
        </div>
      </header>

      <!-- Account Card -->
      <section class="card card-accent profile-card animate-in delay-1">
        <div class="profile-left">
          <div class="avatar-lg">{{ initials() }}</div>
          <div>
            <strong>{{ auth.currentUser()?.name }}</strong>
            <div class="muted small">{{ auth.currentUser()?.email }}</div>
            <span class="badge badge-lime" style="margin-top:6px">{{ auth.currentUser()?.role }}</span>
          </div>
        </div>
        <button class="btn btn-danger btn-sm" (click)="auth.logout()">Sair</button>
      </section>

      <!-- Weekly Goal Stepper -->
      <section class="card row-between animate-in delay-1">
        <div>
          <span class="eyebrow">Consistência</span>
          <h3>Meta Semanal</h3>
        </div>
        <div class="stepper">
          <button class="btn btn-ghost btn-icon" (click)="stepGoal(-1)" [disabled]="ws.weeklyGoal() <= 1">−</button>
          <span class="mono step-val">{{ ws.weeklyGoal() }}x</span>
          <button class="btn btn-ghost btn-icon" (click)="stepGoal(1)" [disabled]="ws.weeklyGoal() >= 7">+</button>
        </div>
      </section>

      <!-- Epley Interactive 1RM Simulator & Load Zones -->
      <section class="card stack-sm animate-in delay-2">
        <div class="row-between">
          <div>
            <span class="eyebrow">Motor Científico</span>
            <h3>Calculadora Epley 1RM</h3>
          </div>
          <span class="badge badge-lime mono">{{ simResult() }} kg</span>
        </div>

        <div class="grid-3">
          <div class="field">
            <label>Carga (kg)</label>
            <input class="input mono" type="number" [ngModel]="simW()" (ngModelChange)="simW.set(+$event)" />
          </div>
          <div class="field">
            <label>Reps</label>
            <input class="input mono" type="number" [ngModel]="simR()" (ngModelChange)="simR.set(+$event)" />
          </div>
          <div class="field">
            <label>RIR</label>
            <input class="input mono" type="number" min="0" max="10" [ngModel]="simRir()" (ngModelChange)="simRir.set(+$event)" />
          </div>
        </div>

        <div class="zones-grid">
          @for (z of trainingZones(); track z.pct) {
            <div class="zone-chip">
              <span class="muted mono">{{ z.pct }}%</span>
              <strong class="mono">{{ z.kg }} kg</strong>
              <small class="muted">{{ z.reps }}</small>
            </div>
          }
        </div>
      </section>

      <!-- Offline Sync & Data Privacy -->
      <section class="card stack-sm animate-in delay-3">
        <div class="row-between">
          <div>
            <span class="eyebrow">PWA &amp; Privacidade</span>
            <h3>Sincronização e Dados</h3>
          </div>
          <span class="badge" [class.badge-lime]="ws.isOnline()" [class.badge-warn]="!ws.isOnline()">
            {{ ws.isOnline() ? 'Online' : 'Offline' }}
          </span>
        </div>

        <div class="sync-meta">
          <span class="muted small">Pendências na fila offline:</span>
          <strong class="mono">{{ ws.pendingCount() }}</strong>
        </div>

        @if (ws.lastSyncError()) {
          <p class="err-txt">{{ ws.lastSyncError() }}</p>
        }

        <button class="btn btn-lime" (click)="ws.exportCSV()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
          Exportar Histórico CSV
        </button>

        <div class="grid-2">
          <button class="btn btn-ghost btn-sm" (click)="ws.resetDemo()">Sincronizar API</button>
          <button class="btn btn-danger btn-sm" (click)="ws.clearAll()">Limpar Cache Local</button>
        </div>
      </section>
    </div>
  `,
  styles: [`
    .stack { display: flex; flex-direction: column; gap: 15px; }
    .stack-sm { display: flex; flex-direction: column; gap: 11px; }
    .page-head h1 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.04em; margin-top: 2px; }
    .row-between { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .profile-card { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .profile-left { display: flex; align-items: center; gap: 13px; }
    .avatar-lg {
      width: 48px;
      height: 48px;
      border-radius: 16px;
      background: var(--lime);
      color: #070709;
      font-weight: 800;
      font-size: 1rem;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .stepper { display: flex; align-items: center; gap: 12px; }
    .step-val { font-size: 1.15rem; font-weight: 800; color: var(--lime); min-width: 30px; text-align: center; }
    .field { display: flex; flex-direction: column; gap: 5px; }
    .field label { font-size: 0.72rem; font-weight: 600; color: var(--muted); }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .zones-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 2px; }
    .zone-chip {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      padding: 8px 4px;
      border-radius: 10px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
    }
    .zone-chip span { font-size: 0.66rem; }
    .zone-chip strong { font-size: 0.78rem; color: var(--text); }
    .zone-chip small { font-size: 0.64rem; }
    .sync-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 12px;
      border-radius: 11px;
      background: var(--bg-elevated);
    }
    .err-txt { color: var(--danger); font-size: 0.78rem; }
  `],
})
export class SettingsComponent {
  auth = inject(AuthService);
  ws = inject(WorkoutService);

  simW = signal(60);
  simR = signal(10);
  simRir = signal(2);

  simResult = computed(() => this.ws.calculateEpley1RM(this.simW(), this.simR(), this.simRir()));

  trainingZones = computed(() => {
    const max = this.simResult();
    return [
      { pct: 90, reps: '3–4 reps', kg: +(max * 0.9).toFixed(1) },
      { pct: 85, reps: '5–6 reps', kg: +(max * 0.85).toFixed(1) },
      { pct: 80, reps: '7–8 reps', kg: +(max * 0.8).toFixed(1) },
      { pct: 75, reps: '10 reps', kg: +(max * 0.75).toFixed(1) },
    ];
  });

  initials = computed(() => {
    const name = this.auth.currentUser()?.name?.trim() || 'VF';
    const parts = name.split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
  });

  stepGoal(delta: number): void {
    void this.ws.updateWeeklyGoal(this.ws.weeklyGoal() + delta);
  }
}
