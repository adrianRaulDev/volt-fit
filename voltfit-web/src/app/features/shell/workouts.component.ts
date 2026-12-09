import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { WorkoutService } from '../../core/services/workout.service';
import {
  LoadIncrement,
  LoggedExercise,
  Routine,
  RoutineExercise,
  SetType,
} from '../../core/models/workout.model';
import {
  CdkDrag,
  CdkDragDrop,
  CdkDragHandle,
  CdkDropList,
  moveItemInArray,
} from '@angular/cdk/drag-drop';

@Component({
  selector: 'app-workouts',
  standalone: true,
  imports: [FormsModule, CdkDropList, CdkDrag, CdkDragHandle],
  template: `
    @if (activeRoutine()) {
      <!-- LIVE WORKOUT HUD -->
      <div class="stack animate-in">
        <div class="card card-accent live-hud">
          <div class="row-between">
            <div class="live-title">
              <span class="badge badge-lime"><span class="live-dot"></span> EM ANDAMENTO</span>
              <h2>{{ activeRoutine()!.name }}</h2>
            </div>
            <div class="elapsed mono">{{ elapsedLabel() }}</div>
          </div>

          <div class="hud-progress">
            <div class="hud-track">
              <div class="hud-fill" [style.width.%]="completionPct()"></div>
            </div>
            <span class="mono small muted">{{ completedSetsCount() }}/{{ totalSetsCount() }} séries</span>
          </div>
        </div>

        <!-- Dynamic Rest Timer Floating Banner -->
        @if (restLeft() > 0) {
          <div class="card rest-card animate-in">
            <div class="rest-info">
              <span class="eyebrow">Descanso</span>
              <strong class="mono rest-clock">{{ formatSec(restLeft()) }}</strong>
            </div>
            <div class="rest-controls">
              <button class="btn btn-ghost btn-sm mono" (click)="adjustRest(-15)">-15s</button>
              <button class="btn btn-ghost btn-sm mono" (click)="adjustRest(15)">+15s</button>
              <button class="btn btn-lime btn-sm" (click)="skipRest()">Pular</button>
            </div>
          </div>
        }

        @for (ex of liveExercises(); track ex.exerciseId; let ei = $index) {
          @let meta = activeRoutine()!.exercises[ei];
          @let sug = ws.suggestProgression(meta);

          <article class="card stack-sm">
            <div class="row-between">
              <div>
                <span class="eyebrow">{{ meta.muscleGroup }}</span>
                <h3>{{ ex.name }}</h3>
              </div>
              <span class="badge badge-muted mono">±{{ meta.increment }} kg</span>
            </div>

            @if (sug) {
              <div class="epley-card">
                <div class="row-between">
                  <div class="epley-main">
                    <span class="badge" [class.badge-warn]="sug.cappedBySafety" [class.badge-lime]="!sug.cappedBySafety">
                      {{ sug.actionLabel }}
                    </span>
                    <strong class="mono epley-target">{{ sug.suggestedWeight }} kg × {{ sug.suggestedReps }}</strong>
                  </div>
                  <button class="btn btn-lime btn-sm" (click)="applySuggestion(ei, sug.suggestedWeight, sug.suggestedReps)">
                    Aplicar
                  </button>
                </div>

                <div class="row-between epley-sub">
                  <span class="small muted mono">1RM Epley: {{ sug.estimated1RM }} kg</span>
                  <button type="button" class="link-btn" (click)="toggleFormula(ei)">
                    {{ expandedFormula() === ei ? 'Ocultar cálculo' : 'Ver cálculo' }}
                  </button>
                </div>

                @if (expandedFormula() === ei) {
                  <p class="formula-note animate-in">{{ sug.explanation }}</p>
                }
              </div>
            }

            <input class="input note-input" [(ngModel)]="ex.notes" placeholder="Adicionar nota técnica (ex.: banco 30°, pausa 1s)..." />

            <div class="set-header">
              <span>Tipo</span>
              <span>Carga (kg)</span>
              <span>Reps</span>
              <span>RIR</span>
              <span>OK</span>
            </div>

            @for (st of ex.sets; track $index; let si = $index) {
              <div class="set-row" [class.done]="st.completed">
                <select class="select mini mono" [(ngModel)]="st.type">
                  <option value="W">W</option>
                  <option value="N">N</option>
                  <option value="D">D</option>
                  <option value="F">F</option>
                </select>
                <input class="input mini mono" type="number" step="0.5" [(ngModel)]="st.weight" placeholder="kg" />
                <input class="input mini mono" type="number" [(ngModel)]="st.reps" placeholder="reps" />
                <input class="input mini mono" type="number" min="0" max="10" [(ngModel)]="st.rir" placeholder="RIR" />
                <button
                  type="button"
                  class="check-btn"
                  [class.checked]="st.completed"
                  (click)="toggleSet(ei, si, meta.restSeconds)"
                  aria-label="Concluir série">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </button>
              </div>
            }

            <button class="btn btn-ghost btn-sm" (click)="addSet(ei)">+ Adicionar Série</button>
          </article>
        }

        <div class="grid-2">
          <button class="btn btn-danger" (click)="cancelLive()">Descartar</button>
          <button class="btn btn-lime" (click)="finishLive()">Finalizar Treino</button>
        </div>
      </div>
    } @else {
      <!-- ROUTINES HUB -->
      <div class="stack">
        <header class="page-head animate-in">
          <div>
            <span class="eyebrow">Planejamento</span>
            <h1>Treinos &amp; Fichas</h1>
          </div>
          <span class="badge badge-muted mono">{{ ws.routines().length }} fichas</span>
        </header>

        <div class="grid-2 animate-in delay-1">
          <button class="btn btn-lime" (click)="openPanel('new')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Nova Ficha
          </button>
          <button class="btn btn-ghost" (click)="openPanel('gen')">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z" />
            </svg>
            Gerador Smart
          </button>
        </div>

        <!-- Smart Routine Generator -->
        @if (activePanel() === 'gen') {
          <section class="card card-accent stack-sm animate-in">
            <div class="row-between">
              <div>
                <span class="eyebrow">Montagem Inteligente</span>
                <h3>Gerar Divisão Personalizada</h3>
              </div>
              <button class="btn btn-ghost btn-icon" (click)="activePanel.set(null)">✕</button>
            </div>

            <div class="grid-2">
              <div class="field">
                <label>Objetivo</label>
                <select class="select" [(ngModel)]="genGoal">
                  <option value="hypertrophy">Hipertrofia (8–12)</option>
                  <option value="strength">Força (4–6)</option>
                  <option value="conditioning">Resistência (12–16)</option>
                </select>
              </div>
              <div class="field">
                <label>Nível</label>
                <select class="select" [(ngModel)]="genLevel">
                  <option value="beginner">Iniciante</option>
                  <option value="intermediate">Intermediário</option>
                  <option value="advanced">Avançado</option>
                </select>
              </div>
            </div>

            <div class="field">
              <label>Dias por semana: <strong class="mono">{{ genDays }}x</strong></label>
              <input class="range" type="range" min="2" max="6" [(ngModel)]="genDays" />
            </div>

            <div class="field">
              <label>Restrições / dores articulares</label>
              <div class="chips">
                @for (r of ['ombro', 'joelho', 'lombar']; track r) {
                  <button
                    type="button"
                    class="chip-toggle"
                    [class.active]="genRestrictions.includes(r)"
                    (click)="toggleRestriction(r)">
                    {{ r }}
                  </button>
                }
              </div>
            </div>

            <button class="btn btn-lime" (click)="runGenerator()">Gerar Fichas Agora</button>
          </section>
        }

        <!-- Multi-Exercise Custom Routine Builder (Create & Edit) -->
        @if (activePanel() === 'new') {
          <section class="card stack-sm animate-in" [class.card-accent]="!!editingRoutineId()">
            <div class="row-between">
              <div>
                <span class="eyebrow">{{ editingRoutineId() ? 'Editando Ficha' : 'Builder' }}</span>
                <h3>{{ editingRoutineId() ? 'Editar Ficha' : 'Nova Ficha Personalizada' }}</h3>
              </div>
              <button class="btn btn-ghost btn-icon" (click)="closeBuilder()">✕</button>
            </div>

            <div class="grid-2">
              <input class="input" [(ngModel)]="newName" placeholder="Nome (ex.: Push A)" />
              <input class="input" [(ngModel)]="newSplitTag" placeholder="Tag (PPL, ABC...)" />
            </div>

            <div class="builder-box stack-sm">
              <div class="row-between">
                <span class="eyebrow">{{ editingDraftExId() ? 'Editando Exercício' : 'Adicionar Exercício' }}</span>
                @if (editingDraftExId()) {
                  <button type="button" class="link-btn" (click)="cancelDraftExerciseEdit()">Cancelar edição</button>
                }
              </div>
              <div class="grid-2">
                <input class="input" [(ngModel)]="draftExName" placeholder="Ex.: Supino Reto" />
                <input class="input" [(ngModel)]="draftMuscle" placeholder="Músculo (Peito)" />
              </div>
              <div class="grid-3">
                <select class="select" [(ngModel)]="draftInc">
                  <option [ngValue]="1">±1 kg</option>
                  <option [ngValue]="2">±2 kg</option>
                  <option [ngValue]="2.5">±2,5 kg</option>
                  <option [ngValue]="5">±5 kg</option>
                </select>
                <input class="input mono" type="number" min="1" max="8" [(ngModel)]="draftSets" placeholder="Séries" />
                <input class="input mono" type="number" min="30" max="300" step="15" [(ngModel)]="draftRest" placeholder="Desc. (s)" />
              </div>
              <button type="button" class="btn btn-ghost btn-sm" (click)="saveDraftExercise()">
                {{ editingDraftExId() ? 'Atualizar Exercício' : '+ Incluir Exercício na Ficha' }}
              </button>
            </div>

            @if (draftExercises().length > 0) {
              <div
                class="draft-list"
                cdkDropList
                [cdkDropListData]="draftExercises()"
                (cdkDropListDropped)="dropDraftExercise($event)">
                @for (item of draftExercises(); track item.id) {
                  <div
                    class="draft-row"
                    cdkDrag
                    cdkDragLockAxis="y"
                    [class.editing]="editingDraftExId() === item.id">
                    <button
                      type="button"
                      class="drag-handle"
                      cdkDragHandle
                      aria-label="Arrastar para reordenar exercício">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <circle cx="9" cy="6" r="1.5" />
                        <circle cx="15" cy="6" r="1.5" />
                        <circle cx="9" cy="12" r="1.5" />
                        <circle cx="15" cy="12" r="1.5" />
                        <circle cx="9" cy="18" r="1.5" />
                        <circle cx="15" cy="18" r="1.5" />
                      </svg>
                    </button>
                    <div class="draft-info">
                      <strong>{{ item.name }}</strong>
                      <small class="muted mono">{{ item.muscleGroup }} • {{ item.targetSets }}×{{ item.repMin }}-{{ item.repMax }} • ±{{ item.increment }}kg</small>
                    </div>
                    <div class="draft-actions">
                      <button type="button" class="btn btn-ghost btn-sm" (click)="editDraftExercise(item)">Editar</button>
                      <button type="button" class="btn btn-danger btn-sm" (click)="removeDraftExercise(item.id)">✕</button>
                    </div>
                  </div>
                }
              </div>
            }

            <button
              class="btn btn-lime"
              [disabled]="!newName.trim() || (draftExercises().length === 0 && !draftExName.trim())"
              (click)="saveRoutine()">
              {{ editingRoutineId() ? 'Salvar Alterações' : 'Salvar Ficha' }}
            </button>
          </section>
        }

        <!-- Routine Cards -->
        <div class="stack animate-in delay-2">
          @for (rt of ws.routines(); track rt.id) {
            <article class="card routine-card">
              <div class="row-between">
                <div>
                  <span class="badge badge-muted">{{ rt.splitTag || 'Ficha' }}</span>
                  <h3>{{ rt.name }}</h3>
                </div>
                <button class="btn btn-lime btn-sm" (click)="startLive(rt)">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  Treinar
                </button>
              </div>

              <div class="ex-preview">
                @for (ex of rt.exercises; track ex.id) {
                  <div class="ex-pill-row">
                    <span>{{ ex.name }}</span>
                    <span class="mono muted">{{ ex.targetSets }}×{{ ex.repMin }}-{{ ex.repMax }} • ±{{ ex.increment }}kg</span>
                  </div>
                }
              </div>

              <div class="card-foot">
                <span class="small muted mono">{{ rt.exercises.length }} exercício(s)</span>
                <div class="foot-actions">
                  <button type="button" class="link-edit" (click)="startEdit(rt)">Editar</button>
                  <button type="button" class="link-danger" (click)="deleteRoutine(rt.id)">Excluir ficha</button>
                </div>
              </div>
            </article>
          } @empty {
            <div class="card empty-state">
              <p class="muted small">Nenhuma ficha cadastrada ainda. Crie a sua ou use o Gerador Smart acima.</p>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .stack { display: flex; flex-direction: column; gap: 15px; }
    .stack-sm { display: flex; flex-direction: column; gap: 11px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; }
    .page-head h1 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.04em; margin-top: 2px; }
    .row-between { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field label { font-size: 0.76rem; font-weight: 600; color: var(--text-soft); }
    .range { width: 100%; accent-color: var(--lime); }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip-toggle {
      padding: 7px 13px;
      border-radius: 999px;
      border: 1px solid var(--border);
      background: var(--bg-elevated);
      color: var(--text-soft);
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: capitalize;
      cursor: pointer;
    }
    .chip-toggle.active { background: var(--lime); color: #070709; border-color: var(--lime); }
    .builder-box {
      padding: 12px;
      border-radius: 14px;
      background: var(--bg-elevated);
      border: 1px dashed var(--border-strong);
    }
    .draft-list { display: flex; flex-direction: column; gap: 8px; }
    .draft-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 9px 11px;
      border-radius: 11px;
      background: var(--surface-2);
      border: 1px solid transparent;
    }
    .draft-row.editing {
      border-color: var(--lime-border);
      background: var(--lime-dim);
    }
    .draft-row strong { display: block; font-size: 0.84rem; }
    .draft-row small { font-size: 0.72rem; }
    .draft-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .routine-card { display: flex; flex-direction: column; gap: 12px; }
    .routine-card h3 { font-size: 1.05rem; font-weight: 800; margin-top: 6px; letter-spacing: -0.02em; }
    .ex-preview { display: flex; flex-direction: column; gap: 6px; }
    .ex-pill-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8rem;
      padding: 7px 10px;
      border-radius: 10px;
      background: var(--bg-elevated);
      color: var(--text-soft);
    }
    .card-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 8px;
      border-top: 1px solid var(--border);
    }
    .foot-actions {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .link-edit {
      background: none;
      border: none;
      color: var(--lime);
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
    }
    .link-danger {
      background: none;
      border: none;
      color: var(--danger);
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
    }
    .empty-state { text-align: center; padding: 24px 16px; }

    /* Live Workout HUD */
    .live-hud { display: flex; flex-direction: column; gap: 14px; }
    .live-title h2 { font-size: 1.2rem; font-weight: 800; margin-top: 6px; letter-spacing: -0.02em; }
    .elapsed {
      font-size: 1.05rem;
      font-weight: 800;
      color: var(--lime);
      background: rgba(7, 7, 9, 0.55);
      border: 1px solid var(--lime-border);
      padding: 7px 11px;
      border-radius: 12px;
    }
    .hud-progress { display: flex; align-items: center; gap: 10px; }
    .hud-track { flex: 1; height: 8px; background: rgba(255, 255, 255, 0.08); border-radius: 999px; overflow: hidden; }
    .hud-fill { height: 100%; background: var(--lime); box-shadow: 0 0 12px var(--lime); transition: width 0.3s ease; }
    .rest-card {
      position: sticky;
      top: 64px;
      z-index: 18;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(18, 18, 24, 0.94);
      backdrop-filter: blur(16px);
      border-color: var(--lime-border);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
    }
    .rest-info { display: flex; flex-direction: column; }
    .rest-clock { font-size: 1.45rem; font-weight: 800; color: var(--lime); }
    .rest-controls { display: flex; gap: 6px; }
    .epley-card {
      background: var(--bg-elevated);
      border: 1px solid var(--lime-border);
      border-radius: 14px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .epley-main { display: flex; flex-direction: column; gap: 5px; align-items: flex-start; }
    .epley-target { font-size: 1rem; color: var(--text); }
    .epley-sub { padding-top: 6px; border-top: 1px solid var(--border); }
    .link-btn {
      background: none;
      border: none;
      color: var(--lime);
      font-size: 0.75rem;
      font-weight: 700;
      cursor: pointer;
    }
    .formula-note {
      font-size: 0.76rem;
      color: var(--text-soft);
      background: var(--surface);
      padding: 8px 10px;
      border-radius: 9px;
      line-height: 1.45;
    }
    .note-input { padding: 9px 12px; font-size: 0.8rem; }
    .set-header {
      display: grid;
      grid-template-columns: 56px 1fr 1fr 62px 42px;
      gap: 6px;
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--muted);
      text-transform: uppercase;
      padding-inline: 2px;
    }
    .set-row {
      display: grid;
      grid-template-columns: 56px 1fr 1fr 62px 42px;
      gap: 6px;
      align-items: center;
      padding: 4px;
      border-radius: 12px;
      transition: background 0.2s ease;
    }
    .set-row.done { background: rgba(184, 255, 0, 0.08); }
    .mini { padding: 9px 8px; font-size: 0.84rem; text-align: center; }
    .check-btn {
      height: 38px;
      width: 42px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--surface-2);
      color: var(--muted);
      display: grid;
      place-items: center;
      cursor: pointer;
      transition: background 0.16s ease, color 0.16s ease, transform 0.12s ease;
    }
    .check-btn:active { transform: scale(0.92); }
    .check-btn.checked {
      background: var(--lime);
      border-color: var(--lime);
      color: #070709;
      box-shadow: 0 0 14px rgba(184, 255, 0, 0.35);
    }
    .drag-handle {
      width: 28px;
      height: 36px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--muted);
      display: grid;
      place-items: center;
      cursor: grab;
      touch-action: none;
      flex-shrink: 0;
      transition: color 0.15s ease, background 0.15s ease;
    }
    .drag-handle:hover {
      color: var(--lime);
      background: var(--bg-elevated);
    }
    .drag-handle:active {
      cursor: grabbing;
    }
    .draft-info {
      flex: 1;
      min-width: 0;
    }
    .cdk-drag-placeholder {
      opacity: 0.25;
      border: 1px dashed var(--lime-border);
    }
    .cdk-drag-animating {
      transition: transform 180ms cubic-bezier(0, 0, 0.2, 1);
    }
    .draft-list.cdk-drop-list-dragging .draft-row:not(.cdk-drag-placeholder) {
      transition: transform 180ms cubic-bezier(0, 0, 0.2, 1);
    }
  `],
})
export class WorkoutsComponent implements OnInit, OnDestroy {
  ws = inject(WorkoutService);
  private route = inject(ActivatedRoute);

  activeRoutine = signal<Routine | null>(null);
  liveExercises = signal<LoggedExercise[]>([]);
  restLeft = signal(0);
  elapsedSec = signal(0);
  expandedFormula = signal<number | null>(null);

  private restTimerId?: number;
  private elapsedTimerId?: number;
  private startedAt = 0;

  activePanel = signal<'new' | 'gen' | null>(null);
  editingRoutineId = signal<string | null>(null);
  editingDraftExId = signal<string | null>(null);

  // Builder state
  newName = '';
  newSplitTag = 'Personalizada';
  draftExName = '';
  draftMuscle = 'Geral';
  draftInc: LoadIncrement = 2;
  draftSets = 3;
  draftRest = 90;
  draftExercises = signal<RoutineExercise[]>([]);

  // Generator state
  genGoal: 'hypertrophy' | 'strength' | 'conditioning' = 'hypertrophy';
  genLevel: 'beginner' | 'intermediate' | 'advanced' = 'intermediate';
  genDays = 3;
  genRestrictions: string[] = [];

  totalSetsCount = computed(() =>
    this.liveExercises().reduce((acc, ex) => acc + ex.sets.length, 0)
  );

  completedSetsCount = computed(() =>
    this.liveExercises().reduce(
      (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
      0
    )
  );

  completionPct = computed(() => {
    const total = this.totalSetsCount();
    return total ? Math.round((this.completedSetsCount() / total) * 100) : 0;
  });

  elapsedLabel = computed(() => this.formatSec(this.elapsedSec()));

  ngOnInit(): void {
    const startId = this.route.snapshot.queryParamMap.get('start');
    if (startId) {
      const found = this.ws.routines().find((r) => r.id === startId);
      if (found) this.startLive(found);
    }
  }

  ngOnDestroy(): void {
    clearInterval(this.restTimerId);
    clearInterval(this.elapsedTimerId);
  }

  openPanel(p: 'new' | 'gen'): void {
    if (p === 'new') {
      if (this.activePanel() === 'new' && !this.editingRoutineId()) {
        this.closeBuilder();
      } else {
        this.resetBuilderState();
        this.activePanel.set('new');
      }
      return;
    }

    this.resetBuilderState();
    this.activePanel.set(this.activePanel() === 'gen' ? null : 'gen');
  }

  startEdit(rt: Routine): void {
    this.resetBuilderState();
    this.editingRoutineId.set(rt.id);
    this.newName = rt.name;
    this.newSplitTag = rt.splitTag || 'Personalizada';
    this.draftExercises.set(rt.exercises.map((ex) => ({ ...ex })));
    this.activePanel.set('new');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  closeBuilder(): void {
    this.resetBuilderState();
    this.activePanel.set(null);
  }

  private resetBuilderState(): void {
    this.editingRoutineId.set(null);
    this.editingDraftExId.set(null);
    this.newName = '';
    this.newSplitTag = 'Personalizada';
    this.draftExName = '';
    this.draftMuscle = 'Geral';
    this.draftInc = 2;
    this.draftSets = 3;
    this.draftRest = 90;
    this.draftExercises.set([]);
  }

  startLive(rt: Routine): void {
    this.startedAt = Date.now();
    this.elapsedSec.set(0);
    this.expandedFormula.set(null);
    clearInterval(this.elapsedTimerId);
    this.elapsedTimerId = window.setInterval(() => {
      this.elapsedSec.set(Math.floor((Date.now() - this.startedAt) / 1000));
    }, 1000);

    this.activeRoutine.set(rt);
    this.liveExercises.set(
      rt.exercises.map((ex) => {
        const last = this.ws.getLastPerformance(ex.name);
        return {
          exerciseId: ex.id,
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          notes: ex.notes || '',
          sets: Array.from({ length: ex.targetSets }, () => ({
            type: 'N' as SetType,
            weight: last?.weight ?? 20,
            reps: last?.reps ?? ex.repMin,
            rir: ex.targetRir,
            completed: false,
          })),
        };
      })
    );
  }

  toggleFormula(idx: number): void {
    this.expandedFormula.set(this.expandedFormula() === idx ? null : idx);
  }

  applySuggestion(exIndex: number, weight: number, reps: number): void {
    this.liveExercises.update((list) =>
      list.map((ex, idx) =>
        idx !== exIndex
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.type === 'W' ? s : { ...s, weight, reps })),
            }
      )
    );
  }

  toggleSet(exIndex: number, setIndex: number, restSec: number): void {
    let startTimer = false;
    this.liveExercises.update((list) =>
      list.map((ex, i) => {
        if (i !== exIndex) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) => {
            if (j !== setIndex) return s;
            startTimer = !s.completed;
            return { ...s, completed: !s.completed };
          }),
        };
      })
    );
    if (startTimer) this.startRest(restSec);
  }

  addSet(exIndex: number): void {
    this.liveExercises.update((list) =>
      list.map((ex, i) =>
        i !== exIndex
          ? ex
          : {
              ...ex,
              sets: [
                ...ex.sets,
                {
                  type: 'N',
                  weight: ex.sets.at(-1)?.weight ?? 20,
                  reps: ex.sets.at(-1)?.reps ?? 10,
                  rir: 2,
                  completed: false,
                },
              ],
            }
      )
    );
  }

  async finishLive(): Promise<void> {
    const rt = this.activeRoutine();
    if (!rt) return;
    const exercises = this.liveExercises();
    const totalVolume = exercises.reduce(
      (sum, ex) => sum + ex.sets.filter((s) => s.completed).reduce((a, s) => a + s.weight * s.reps, 0),
      0
    );
    await this.ws.saveSession({
      routineId: rt.id,
      routineName: rt.name,
      date: new Date().toISOString().slice(0, 10),
      durationMin: Math.max(1, Math.round((Date.now() - this.startedAt) / 60000)),
      totalVolume,
      exercises,
    });
    this.cancelLive();
  }

  cancelLive(): void {
    clearInterval(this.restTimerId);
    clearInterval(this.elapsedTimerId);
    this.restLeft.set(0);
    this.activeRoutine.set(null);
  }

  adjustRest(delta: number): void {
    const next = this.restLeft() + delta;
    if (next <= 0) {
      this.skipRest();
    } else {
      this.restLeft.set(next);
    }
  }

  skipRest(): void {
    clearInterval(this.restTimerId);
    this.restLeft.set(0);
  }

  formatSec(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  toggleRestriction(r: string): void {
    this.genRestrictions = this.genRestrictions.includes(r)
      ? this.genRestrictions.filter((x) => x !== r)
      : [...this.genRestrictions, r];
  }

  async runGenerator(): Promise<void> {
    await this.ws.generateSmartRoutines({
      goal: this.genGoal,
      level: this.genLevel,
      days: this.genDays,
      restrictions: this.genRestrictions,
    });
    this.activePanel.set(null);
  }

  editDraftExercise(item: RoutineExercise): void {
    this.editingDraftExId.set(item.id);
    this.draftExName = item.name;
    this.draftMuscle = item.muscleGroup;
    this.draftInc = item.increment;
    this.draftSets = item.targetSets;
    this.draftRest = item.restSeconds;
  }

  cancelDraftExerciseEdit(): void {
    this.editingDraftExId.set(null);
    this.draftExName = '';
    this.draftMuscle = 'Geral';
    this.draftInc = 2;
    this.draftSets = 3;
    this.draftRest = 90;
  }

  saveDraftExercise(): void {
    if (!this.draftExName.trim()) return;
    const editExId = this.editingDraftExId();

    if (editExId) {
      this.draftExercises.update((list) =>
        list.map((ex) =>
          ex.id !== editExId
            ? ex
            : {
                ...ex,
                name: this.draftExName.trim(),
                muscleGroup: this.draftMuscle.trim() || 'Geral',
                targetSets: Math.max(1, this.draftSets || 3),
                increment: this.draftInc,
                restSeconds: Math.max(30, this.draftRest || 90),
              }
        )
      );
      this.cancelDraftExerciseEdit();
      return;
    }

    const next: RoutineExercise = {
      id: crypto.randomUUID(),
      name: this.draftExName.trim(),
      muscleGroup: this.draftMuscle.trim() || 'Geral',
      targetSets: Math.max(1, this.draftSets || 3),
      repMin: 8,
      repMax: 12,
      targetRir: 2,
      increment: this.draftInc,
      restSeconds: Math.max(30, this.draftRest || 90),
    };
    this.draftExercises.update((list) => [...list, next]);
    this.draftExName = '';
  }

  removeDraftExercise(id: string): void {
    this.draftExercises.update((list) => list.filter((e) => e.id !== id));
    if (this.editingDraftExId() === id) {
      this.cancelDraftExerciseEdit();
    }
  }

  async saveRoutine(): Promise<void> {
    if (this.draftExName.trim()) {
      this.saveDraftExercise();
    }
    if (!this.newName.trim() || this.draftExercises().length === 0) return;

    const payload: Omit<Routine, 'id'> = {
      name: this.newName.trim(),
      splitTag: this.newSplitTag.trim() || 'Personalizada',
      exercises: this.draftExercises(),
    };

    const editId = this.editingRoutineId();
    if (editId) {
      await this.ws.updateRoutine(editId, payload);
    } else {
      await this.ws.addRoutine(payload);
    }

    this.closeBuilder();
  }

  async deleteRoutine(id: string): Promise<void> {
    if (this.editingRoutineId() === id) {
      this.closeBuilder();
    }
    await this.ws.deleteRoutine(id);
  }

  private startRest(sec: number): void {
    clearInterval(this.restTimerId);
    this.restLeft.set(sec);
    this.restTimerId = window.setInterval(() => {
      if (this.restLeft() <= 1) {
        this.restLeft.set(0);
        clearInterval(this.restTimerId);
      } else {
        this.restLeft.update((v) => v - 1);
      }
    }, 1000);
  }
  
  dropDraftExercise(event: CdkDragDrop<RoutineExercise[]>): void {
  if (event.previousIndex === event.currentIndex) return;
  this.draftExercises.update((list) => {
    const copy = [...list];
    moveItemInArray(copy, event.previousIndex, event.currentIndex);
    return copy;
  });
}
}