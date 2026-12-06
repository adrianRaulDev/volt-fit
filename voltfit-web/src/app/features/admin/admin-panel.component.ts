import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';
import { UserRole } from '../../core/models/auth.model';

@Component({
  selector: 'app-admin-panel',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, DatePipe],
  template: `
    <div class="page">
      <header class="page-head animate-in">
        <div>
          <span class="eyebrow">Controle de Acesso</span>
          <h1>Painel Admin</h1>
        </div>
        <button class="btn btn-ghost btn-sm" (click)="refresh()" [disabled]="auth.adminLoading()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" />
          </svg>
          {{ auth.adminLoading() ? 'Sync...' : 'Atualizar' }}
        </button>
      </header>

      <section class="kpi-row animate-in delay-1">
        <div class="card kpi-mini">
          <span class="eyebrow">Pendentes</span>
          <strong class="mono warn-txt">{{ auth.pendingRequests().length }}</strong>
        </div>
        <div class="card kpi-mini">
          <span class="eyebrow">Contas</span>
          <strong class="mono">{{ auth.users().length }}</strong>
        </div>
        <div class="card kpi-mini">
          <span class="eyebrow">Alertas</span>
          <strong class="mono lime-txt">{{ notifier.unreadAdminCount() }}</strong>
        </div>
      </section>

      @if (banner()) {
        <div class="alert animate-in" [class.ok]="banner()!.ok" [class.err]="!banner()!.ok">
          {{ banner()!.text }}
        </div>
      }

      <div class="tabs animate-in delay-1">
        <button [class.active]="tab() === 'requests'" (click)="tab.set('requests')">
          Pedidos ({{ auth.pendingRequests().length }})
        </button>
        <button [class.active]="tab() === 'create'" (click)="tab.set('create')">
          + Novo
        </button>
        <button [class.active]="tab() === 'users'" (click)="tab.set('users')">
          Contas
        </button>
        <button [class.active]="tab() === 'notifs'" (click)="openNotifs()">
          Alertas
        </button>
        <button [class.active]="tab() === 'mail'" (click)="openMailTab()">
          E-mail
        </button>
      </div>

      @if (tab() === 'requests') {
        <div class="stack animate-in">
          @for (req of auth.requests(); track req.id) {
            <article class="card req-card">
              <div class="row-between">
                <div class="user-head">
                  <div class="avatar-sm">{{ getInitials(req.name) }}</div>
                  <div>
                    <strong>{{ req.name }}</strong>
                    <div class="muted small">{{ req.email }}</div>
                  </div>
                </div>
                <span class="badge"
                  [class.badge-warn]="req.status === 'PENDING'"
                  [class.badge-lime]="req.status === 'APPROVED'"
                  [class.badge-danger]="req.status === 'REJECTED'">
                  {{ req.status }}
                </span>
              </div>

              <div class="meta-line muted small">
                <span>Objetivo: <strong>{{ req.goal }}</strong></span>
                <span class="mono">{{ req.requestedAt | date:'dd/MM HH:mm' }}</span>
              </div>

              @if (req.rejectionReason) {
                <div class="danger-box">Motivo: {{ req.rejectionReason }}</div>
              }

              @if (req.status === 'PENDING') {
                <input
                  class="input reason-input"
                  [ngModel]="rejectReasons[req.id] || ''"
                  (ngModelChange)="rejectReasons[req.id] = $event"
                  placeholder="Motivo opcional caso decida recusar..." />

                <div class="actions">
                  <button class="btn btn-lime btn-sm" [disabled]="busyId() === req.id" (click)="approve(req.id)">
                    Aprovar Conta
                  </button>
                  <button class="btn btn-danger btn-sm" [disabled]="busyId() === req.id" (click)="reject(req.id)">
                    Recusar
                  </button>
                </div>
              }
            </article>
          } @empty {
            <div class="card empty">Nenhuma solicitação de conta registrada.</div>
          }
        </div>
      }

      @if (tab() === 'create') {
        <form [formGroup]="createForm" (ngSubmit)="onCreateUser()" class="card stack animate-in">
          <div>
            <span class="eyebrow">Cadastro Direto</span>
            <h3>Criar novo usuário</h3>
          </div>
          <input class="input" formControlName="name" placeholder="Nome completo" />
          <input class="input" type="email" formControlName="email" placeholder="E-mail" />
          <input class="input" type="password" formControlName="password" placeholder="Senha inicial (mín. 6)" />
          <input class="input" formControlName="goal" placeholder="Objetivo (ex.: Hipertrofia)" />
          <select class="select" formControlName="role">
            <option value="USER">Usuário Comum (Atleta)</option>
            <option value="ADMIN">Administrador</option>
          </select>
          <button class="btn btn-lime" type="submit" [disabled]="createForm.invalid || busyCreate()">
            {{ busyCreate() ? 'Salvando...' : 'Criar conta ativa' }}
          </button>
        </form>
      }

      @if (tab() === 'users') {
        <div class="stack animate-in">
          @for (u of auth.users(); track u.id) {
            <div class="card row-between">
              <div class="user-head">
                <div class="avatar-sm" [class.admin]="u.role === 'ADMIN'">{{ getInitials(u.name) }}</div>
                <div>
                  <strong>{{ u.name }}</strong>
                  <div class="muted small">{{ u.email }}</div>
                  <div class="badges-inline">
                    <span class="badge" [class.badge-lime]="u.role === 'ADMIN'" [class.badge-muted]="u.role === 'USER'">
                      {{ u.role }}
                    </span>
                    @if (!u.active) {
                      <span class="badge badge-danger">INATIVO</span>
                    }
                  </div>
                </div>
              </div>
              @if (u.id !== auth.currentUser()?.id) {
                <button
                  class="btn btn-ghost btn-sm"
                  [disabled]="busyId() === u.id"
                  (click)="toggleActive(u.id)">
                  {{ u.active ? 'Desativar' : 'Reativar' }}
                </button>
              }
            </div>
          }
        </div>
      }

      @if (tab() === 'notifs') {
        <div class="stack animate-in">
          <div class="card card-accent info-mail">
            <span class="badge badge-lime">
              {{ auth.mailSettings()?.enabled ? 'SMTP Customizado Ativo' : 'Usando Mailpit Local' }}
            </span>
            <p class="small muted">
              Configure seu e-mail destinatário e servidor SMTP na aba <strong>E-mail</strong> para receber e enviar avisos reais.
            </p>
          </div>

          @for (n of notifier.notifications(); track n.id) {
            <div class="card notif-card" [class.unread]="!n.read">
              <div class="row-between">
                <div class="notif-title">
                  @if (!n.read) {
                    <span class="live-dot"></span>
                  }
                  <strong>{{ n.title }}</strong>
                </div>
                <small class="muted mono">{{ n.createdAt | date:'dd/MM HH:mm' }}</small>
              </div>
              <p class="small muted">{{ n.message }}</p>
            </div>
          } @empty {
            <div class="card empty">Sem notificações no aplicativo.</div>
          }
        </div>
      }

      @if (tab() === 'mail') {
        <form [formGroup]="mailForm" (ngSubmit)="onSaveMail()" class="card stack animate-in">
          <div class="row-between">
            <div>
              <span class="eyebrow">Notificações &amp; SMTP</span>
              <h3>Configuração de E-mail</h3>
            </div>
            <span class="badge" [class.badge-lime]="mailForm.value.enabled" [class.badge-muted]="!mailForm.value.enabled">
              {{ mailForm.value.enabled ? 'SMTP Real' : 'Mailpit' }}
            </span>
          </div>

          <div class="field">
            <label>E-mail(s) para receber alertas de novas contas</label>
            <input
              class="input"
              formControlName="notificationEmail"
              placeholder="seu-email@gmail.com (ou vários separados por vírgula)" />
            <small class="muted hint-xs">Se ficar vazio, o alerta vai para os e-mails das contas Admin ativas.</small>
          </div>

          <div class="preset-box">
            <span class="eyebrow">Preenchimento rápido</span>
            <div class="preset-row">
              <button type="button" class="btn btn-ghost btn-sm" (click)="applyPreset('gmail')">Gmail</button>
              <button type="button" class="btn btn-ghost btn-sm" (click)="applyPreset('outlook')">Outlook</button>
              <button type="button" class="btn btn-ghost btn-sm" (click)="applyPreset('brevo')">Brevo</button>
              <button type="button" class="btn btn-ghost btn-sm" (click)="applyPreset('mailpit')">Mailpit</button>
            </div>
          </div>

          <label class="toggle-row">
            <input type="checkbox" formControlName="enabled" />
            <span>Ativar envio real via servidor SMTP (sai do Mailpit)</span>
          </label>

          @if (mailForm.value.enabled) {
            <div class="smtp-box stack animate-in">
              <div class="grid-host">
                <div class="field">
                  <label>Servidor SMTP (Host)</label>
                  <input class="input" formControlName="smtpHost" placeholder="smtp.gmail.com" />
                </div>
                <div class="field">
                  <label>Porta</label>
                  <input class="input mono" type="number" formControlName="smtpPort" />
                </div>
              </div>

              <div class="field">
                <label>Usuário SMTP (seu e-mail remetente)</label>
                <input class="input" type="email" formControlName="smtpUsername" placeholder="seu-email@gmail.com" />
              </div>

              <div class="field">
                <div class="row-between">
                  <label>Senha SMTP / Senha de App</label>
                  @if (auth.mailSettings()?.hasPassword) {
                    <span class="badge badge-lime">Senha salva</span>
                  }
                </div>
                <input
                  class="input"
                  type="password"
                  formControlName="smtpPassword"
                  [placeholder]="auth.mailSettings()?.hasPassword ? 'Deixe em branco para manter a senha atual' : 'Cole a Senha de App de 16 dígitos'" />
                <small class="muted hint-xs">No Gmail, gere uma Senha de App na Conta Google (com 2FA ativo).</small>
              </div>

              <div class="field">
                <label>Remetente (From)</label>
                <input class="input" type="email" formControlName="fromAddress" placeholder="Opcional (usa o Usuário SMTP)" />
              </div>

              <div class="checks-inline">
                <label class="toggle-row">
                  <input type="checkbox" formControlName="smtpAuth" />
                  <span>SMTP Auth</span>
                </label>
                <label class="toggle-row">
                  <input type="checkbox" formControlName="starttls" />
                  <span>STARTTLS</span>
                </label>
              </div>
            </div>
          }

          <button class="btn btn-lime" type="submit" [disabled]="busyMail()">
            {{ busyMail() ? 'Salvando...' : 'Salvar Configurações' }}
          </button>

          <div class="test-box stack">
            <span class="eyebrow">Testar Disparo Agora</span>
            <div class="test-row">
              <input
                class="input"
                type="email"
                [ngModel]="testEmailTarget"
                [ngModelOptions]="{ standalone: true }"
                (ngModelChange)="testEmailTarget = $event"
                placeholder="Destino do teste (usa o destinatário acima se vazio)" />
              <button type="button" class="btn btn-ghost btn-sm" [disabled]="busyTest()" (click)="onTestMail()">
                {{ busyTest() ? 'Enviando...' : 'Enviar Teste' }}
              </button>
            </div>
          </div>
        </form>
      }
    </div>
  `,
  styles: [`
    .page { display: flex; flex-direction: column; gap: 15px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; }
    .page-head h1 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.04em; margin-top: 2px; }
    .kpi-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .kpi-mini { padding: 12px; display: flex; flex-direction: column; gap: 4px; text-align: center; }
    .kpi-mini strong { font-size: 1.3rem; font-weight: 800; }
    .warn-txt { color: var(--warn); }
    .lime-txt { color: var(--lime); }
    .tabs {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 4px;
      padding: 4px;
      border-radius: 14px;
      background: var(--surface);
      border: 1px solid var(--border);
    }
    .tabs button {
      background: transparent;
      border: none;
      color: var(--muted);
      border-radius: 10px;
      padding: 9px 2px;
      font-family: var(--font-sans);
      font-size: 0.68rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.18s ease, color 0.18s ease;
    }
    .tabs button.active { background: var(--lime); color: #070709; }
    .stack { display: flex; flex-direction: column; gap: 11px; }
    .req-card { display: flex; flex-direction: column; gap: 10px; }
    .row-between { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .user-head { display: flex; align-items: center; gap: 11px; min-width: 0; }
    .avatar-sm {
      width: 36px;
      height: 36px;
      border-radius: 11px;
      background: var(--surface-2);
      border: 1px solid var(--border);
      color: var(--text);
      font-size: 0.76rem;
      font-weight: 800;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .avatar-sm.admin { background: var(--lime-dim); border-color: var(--lime-border); color: var(--lime); }
    .meta-line {
      display: flex;
      justify-content: space-between;
      padding-top: 8px;
      border-top: 1px solid var(--border);
    }
    .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .reason-input { padding: 9px 11px; font-size: 0.8rem; }
    .badges-inline { display: flex; gap: 6px; margin-top: 4px; }
    .info-mail { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
    .notif-card { display: flex; flex-direction: column; gap: 6px; }
    .notif-card.unread { border-color: var(--lime-border); }
    .notif-title { display: flex; align-items: center; gap: 8px; }
    .alert { padding: 11px 13px; border-radius: 12px; font-size: 0.82rem; font-weight: 600; line-height: 1.4; }
    .alert.ok { background: var(--lime-dim); color: var(--lime); border: 1px solid var(--lime-border); }
    .alert.err { background: var(--danger-dim); color: var(--danger); border: 1px solid rgba(255, 77, 94, 0.35); }
    .danger-box {
      padding: 8px 10px;
      border-radius: 9px;
      background: var(--danger-dim);
      color: var(--danger);
      font-size: 0.77rem;
    }
    .field { display: flex; flex-direction: column; gap: 5px; }
    .field label { font-size: 0.76rem; font-weight: 600; color: var(--text-soft); }
    .hint-xs { font-size: 0.71rem; line-height: 1.35; }
    .preset-box { display: flex; flex-direction: column; gap: 7px; }
    .preset-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .toggle-row { display: flex; align-items: center; gap: 9px; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .toggle-row input { width: 17px; height: 17px; accent-color: var(--lime); }
    .smtp-box {
      padding: 13px;
      border-radius: 14px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
    }
    .grid-host { display: grid; grid-template-columns: 1fr 92px; gap: 8px; }
    .checks-inline { display: flex; gap: 18px; padding-top: 2px; }
    .test-box {
      margin-top: 4px;
      padding-top: 12px;
      border-top: 1px solid var(--border);
    }
    .test-row { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; }
    .empty { text-align: center; color: var(--muted); font-size: 0.85rem; padding: 24px; }
  `],
})
export class AdminPanelComponent implements OnInit {
  auth = inject(AuthService);
  notifier = inject(NotificationService);
  private fb = inject(FormBuilder);

  tab = signal<'requests' | 'create' | 'users' | 'notifs' | 'mail'>('requests');
  busyId = signal<string | null>(null);
  busyCreate = signal(false);
  busyMail = signal(false);
  busyTest = signal(false);
  banner = signal<{ ok: boolean; text: string } | null>(null);
  rejectReasons: Record<string, string> = {};
  testEmailTarget = '';

  createForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    goal: ['Hipertrofia'],
    role: ['USER' as UserRole, Validators.required],
  });

  mailForm = this.fb.nonNullable.group({
    enabled: [false],
    notificationEmail: [''],
    smtpHost: ['smtp.gmail.com'],
    smtpPort: [587],
    smtpUsername: [''],
    smtpPassword: [''],
    fromAddress: [''],
    smtpAuth: [true],
    starttls: [true],
  });

  ngOnInit(): void {
    void this.refresh();
  }

  getInitials(name: string): string {
    const parts = (name || 'VF').trim().split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
  }

  async refresh(): Promise<void> {
    this.banner.set(null);
    await Promise.all([this.auth.loadAdminData(), this.loadMailForm()]);
  }

  async openNotifs(): Promise<void> {
    this.tab.set('notifs');
    if (this.notifier.unreadAdminCount() > 0) {
      await this.notifier.markAllAdminRead();
    }
  }

  async openMailTab(): Promise<void> {
    this.tab.set('mail');
    await this.loadMailForm();
  }

  private async loadMailForm(): Promise<void> {
    const cfg = await this.auth.loadMailSettings();
    if (!cfg) return;
    this.mailForm.patchValue({
      enabled: cfg.enabled,
      notificationEmail: cfg.notificationEmail,
      smtpHost: cfg.smtpHost || 'smtp.gmail.com',
      smtpPort: cfg.smtpPort || 587,
      smtpUsername: cfg.smtpUsername,
      smtpPassword: '',
      fromAddress: cfg.fromAddress,
      smtpAuth: cfg.smtpAuth,
      starttls: cfg.starttls,
    });
  }

  applyPreset(provider: 'gmail' | 'outlook' | 'brevo' | 'mailpit'): void {
    if (provider === 'mailpit') {
      this.mailForm.patchValue({ enabled: false });
      return;
    }
    const hosts = {
      gmail: 'smtp.gmail.com',
      outlook: 'smtp.office365.com',
      brevo: 'smtp-relay.brevo.com',
    };
    this.mailForm.patchValue({
      enabled: true,
      smtpHost: hosts[provider],
      smtpPort: 587,
      smtpAuth: true,
      starttls: true,
    });
  }

  async onSaveMail(): Promise<void> {
    this.busyMail.set(true);
    this.banner.set(null);
    const raw = this.mailForm.getRawValue();
    const res = await this.auth.saveMailSettings({
      ...raw,
      smtpPort: Number(raw.smtpPort) || 587,
      smtpPassword: raw.smtpPassword.trim() || undefined,
    });
    this.busyMail.set(false);

    if (!res.ok) {
      this.banner.set({ ok: false, text: res.error || 'Erro ao salvar.' });
      return;
    }
    this.mailForm.patchValue({ smtpPassword: '' });
    this.banner.set({
      ok: true,
      text: raw.enabled
        ? 'Configurações SMTP salvas! Use "Enviar Teste" abaixo para confirmar a entrega.'
        : 'Destinatário salvo! O envio continua usando o Mailpit local.',
    });
  }

  async onTestMail(): Promise<void> {
    this.busyTest.set(true);
    this.banner.set(null);
    const res = await this.auth.sendTestEmail(this.testEmailTarget);
    this.busyTest.set(false);
    this.banner.set({ ok: res.ok, text: res.message });
  }

  async approve(id: string): Promise<void> {
    this.busyId.set(id);
    const res = await this.auth.approveRequest(id);
    this.busyId.set(null);
    this.banner.set(
      res.ok
        ? { ok: true, text: 'Conta aprovada! O usuário recebeu a confirmação por e-mail.' }
        : { ok: false, text: res.error || 'Erro ao aprovar conta.' }
    );
  }

  async reject(id: string): Promise<void> {
    this.busyId.set(id);
    const res = await this.auth.rejectRequest(id, this.rejectReasons[id]);
    this.busyId.set(null);
    this.banner.set(
      res.ok
        ? { ok: true, text: 'Solicitação recusada e notificada por e-mail.' }
        : { ok: false, text: res.error || 'Erro ao recusar solicitação.' }
    );
  }

  async onCreateUser(): Promise<void> {
    this.busyCreate.set(true);
    const res = await this.auth.createUserByAdmin(this.createForm.getRawValue());
    this.busyCreate.set(false);
    if (!res.ok) {
      this.banner.set({ ok: false, text: res.error || 'Erro ao criar usuário.' });
      return;
    }
    this.banner.set({ ok: true, text: 'Usuário criado e ativado no PostgreSQL!' });
    this.createForm.reset({ name: '', email: '', password: '', goal: 'Hipertrofia', role: 'USER' });
  }

  async toggleActive(userId: string): Promise<void> {
    this.busyId.set(userId);
    const res = await this.auth.toggleUserActive(userId);
    this.busyId.set(null);
    if (!res.ok) {
      this.banner.set({ ok: false, text: res.error || 'Não foi possível atualizar status.' });
    }
  }
}
