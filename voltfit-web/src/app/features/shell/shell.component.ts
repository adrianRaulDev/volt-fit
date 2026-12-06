import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { WorkoutService } from '../../core/services/workout.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="top-bar">
      <a routerLink="/app/hoje" class="brand-link">
        <span class="mini-bolt">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z" />
          </svg>
        </span>
        <span class="brand-name">VOLT<span>.FIT</span></span>
      </a>

      <div class="top-actions">
        @if (auth.isAdmin()) {
          <a routerLink="/app/admin" class="admin-pill" routerLinkActive="active">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
            </svg>
            <span>Admin</span>
            @if (adminBadgeCount() > 0) {
              <span class="count-dot mono">{{ adminBadgeCount() }}</span>
            }
          </a>
        }
        <a routerLink="/app/ajustes" class="avatar-chip" [title]="auth.currentUser()?.name || ''">
          {{ initials() }}
        </a>
      </div>
    </header>

    @if (!ws.isOnline() || ws.pendingCount() > 0 || ws.syncing()) {
      <div class="sync-banner animate-in" [class.offline]="!ws.isOnline()">
        <div class="sync-left">
          <span class="status-dot" [class.warn]="!ws.isOnline()"></span>
          <span>
            @if (!ws.isOnline()) {
              Modo offline • {{ ws.pendingCount() }} pendência(s) no aparelho
            } @else if (ws.syncing()) {
              Sincronizando {{ ws.pendingCount() }} item(ns) com a API...
            } @else {
              {{ ws.pendingCount() }} registro(s) aguardando envio
            }
          </span>
        </div>

        @if (ws.isOnline() && ws.pendingCount() > 0 && !ws.syncing()) {
          <button class="sync-btn" (click)="ws.flushSyncQueue()">Sincronizar</button>
        }
      </div>
    }

    @if (updateAvailable()) {
      <div class="update-banner animate-in">
        <span>Nova versão do VOLT.FIT disponível.</span>
        <button class="sync-btn" (click)="applyUpdate()">Atualizar</button>
      </div>
    }

    <main class="content">
      <router-outlet />
    </main>

    <div class="nav-dock">
      <nav class="bottom-nav" aria-label="Navegação principal">
        <a routerLink="/app/hoje" routerLinkActive="active" class="nav-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z" />
          </svg>
          <span>Hoje</span>
        </a>
        <a routerLink="/app/agenda" routerLinkActive="active" class="nav-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="3" /><path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
          <span>Agenda</span>
        </a>
        <a routerLink="/app/treinos" routerLinkActive="active" class="nav-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m6.5 6.5 11 11M21 21l-1-1M3 3l1 1m14 14 2-2m-16-8 2-2m6-2 4 4m-10 4 4 4" />
          </svg>
          <span>Treinos</span>
        </a>
        <a routerLink="/app/evolucao" routerLinkActive="active" class="nav-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 3v18h18" /><path d="m7 15 4-4 3 3 6-7" />
          </svg>
          <span>Evolução</span>
        </a>
        <a routerLink="/app/ajustes" routerLinkActive="active" class="nav-item">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
          <span>Ajustes</span>
        </a>
      </nav>
    </div>
  `,
  styles: [`
    .top-bar {
      position: sticky;
      top: 0;
      z-index: 25;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 18px;
      background: rgba(7, 7, 9, 0.82);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border-bottom: 1px solid var(--border);
    }
    .brand-link {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      text-decoration: none;
      color: var(--text);
    }
    .mini-bolt {
      width: 28px;
      height: 28px;
      border-radius: 9px;
      background: var(--lime);
      color: #070709;
      display: grid;
      place-items: center;
      box-shadow: 0 0 16px rgba(184, 255, 0, 0.3);
    }
    .brand-name {
      font-weight: 800;
      font-size: 1.05rem;
      letter-spacing: -0.04em;
    }
    .brand-name span { color: var(--lime); }
    .top-actions { display: flex; align-items: center; gap: 10px; }
    .admin-pill {
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 999px;
      background: var(--lime-dim);
      color: var(--lime);
      font-size: 0.76rem;
      font-weight: 700;
      border: 1px solid var(--lime-border);
      transition: background 0.18s ease, transform 0.14s ease;
    }
    .admin-pill:hover { background: rgba(184, 255, 0, 0.2); }
    .admin-pill.active { background: var(--lime); color: #070709; }
    .count-dot {
      background: var(--danger);
      color: #fff;
      border-radius: 999px;
      padding: 1px 6px;
      font-size: 0.68rem;
      font-weight: 800;
    }
    .avatar-chip {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--surface-3), var(--surface));
      border: 1px solid var(--border-strong);
      color: var(--text);
      font-size: 0.76rem;
      font-weight: 800;
      display: grid;
      place-items: center;
      text-decoration: none;
      transition: border-color 0.2s ease;
    }
    .avatar-chip:hover { border-color: var(--lime); color: var(--lime); }
    .sync-banner, .update-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      padding: 9px 16px;
      font-size: 0.76rem;
      font-weight: 600;
      background: var(--lime-dim);
      color: var(--lime);
      border-bottom: 1px solid rgba(184, 255, 0, 0.22);
    }
    .sync-banner.offline {
      background: var(--warn-dim);
      color: var(--warn);
      border-bottom-color: rgba(255, 176, 32, 0.25);
    }
    .sync-left { display: flex; align-items: center; gap: 8px; }
    .status-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--lime); }
    .status-dot.warn { background: var(--warn); }
    .sync-btn {
      border: none;
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 0.72rem;
      font-weight: 800;
      background: var(--lime);
      color: #070709;
      cursor: pointer;
    }
    .content { padding: 18px 16px 104px; }
    .nav-dock {
      position: fixed;
      bottom: 0;
      left: 50%;
      transform: translateX(-50%);
      width: 100%;
      max-width: 460px;
      padding: 0 14px calc(12px + env(safe-area-inset-bottom));
      z-index: 30;
      pointer-events: none;
    }
    .bottom-nav {
      pointer-events: auto;
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 4px;
      padding: 7px;
      border-radius: 22px;
      background: rgba(18, 18, 24, 0.86);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      border: 1px solid var(--border-strong);
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    }
    .nav-item {
      text-decoration: none;
      color: var(--muted);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 8px 4px;
      border-radius: 15px;
      font-size: 0.67rem;
      font-weight: 700;
      transition: color 0.18s ease, background 0.2s ease, transform 0.14s ease;
    }
    .nav-item:active { transform: scale(0.94); }
    .nav-item.active {
      color: #070709;
      background: var(--lime);
      box-shadow: 0 4px 16px rgba(184, 255, 0, 0.28);
    }
  `],
})
export class ShellComponent implements OnInit {
  auth = inject(AuthService);
  notifier = inject(NotificationService);
  ws = inject(WorkoutService);
  private swUpdate = inject(SwUpdate);

  updateAvailable = signal(false);

  adminBadgeCount = computed(
    () => this.auth.pendingRequests().length + this.notifier.unreadAdminCount()
  );

  initials = computed(() => {
    const name = this.auth.currentUser()?.name?.trim() || 'VF';
    const parts = name.split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
  });

  ngOnInit(): void {
    if (!this.swUpdate.isEnabled) return;
    this.swUpdate.versionUpdates
      .pipe(filter((evt): evt is VersionReadyEvent => evt.type === 'VERSION_READY'))
      .subscribe(() => this.updateAvailable.set(true));
  }

  async applyUpdate(): Promise<void> {
    await this.swUpdate.activateUpdate();
    window.location.reload();
  }
}
