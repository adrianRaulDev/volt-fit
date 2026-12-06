import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="auth-wrap">
      <div class="ambient-orb" aria-hidden="true"></div>

      <header class="brand animate-in">
        <div class="logo-mark">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2Z" />
          </svg>
        </div>
        <span class="eyebrow">Performance &amp; Sobrecarga Progressiva</span>
        <h1>VOLT<span>.FIT</span></h1>
        <p>Treinos offline-first com motor científico Epley e controle total de cargas.</p>
      </header>

      <div class="segmented animate-in delay-1">
        <div class="slider" [class.right]="mode() === 'request'"></div>
        <button type="button" [class.active]="mode() === 'login'" (click)="setMode('login')">
          Entrar
        </button>
        <button type="button" [class.active]="mode() === 'request'" (click)="setMode('request')">
          Solicitar Conta
        </button>
      </div>

      @if (feedback()) {
        <div class="alert animate-in" [class.ok]="feedback()!.ok" [class.err]="!feedback()!.ok">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            @if (feedback()!.ok) {
              <path d="M20 6 9 17l-5-5" />
            } @else {
              <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" />
            }
          </svg>
          <span>{{ feedback()!.text }}</span>
        </div>
      }

      @if (mode() === 'login') {
        <form [formGroup]="loginForm" (ngSubmit)="onLogin()" class="card card-glass form-stack animate-in delay-2">
          <div class="field">
            <label for="login-email">E-mail</label>
            <div class="input-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" />
              </svg>
              <input id="login-email" class="input with-icon" type="email" formControlName="email" placeholder="voce@voltfit.app" />
            </div>
          </div>

          <div class="field">
            <label for="login-pass">Senha</label>
            <div class="input-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <input
                id="login-pass"
                class="input with-icon with-right"
                [type]="showPass() ? 'text' : 'password'"
                formControlName="password"
                placeholder="Sua senha" />
              <button type="button" class="eye-btn" (click)="showPass.set(!showPass())" aria-label="Mostrar senha">
                @if (showPass()) {
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.8 21.8 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-3.17 4.49M1 1l22 22" />
                  </svg>
                } @else {
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" />
                  </svg>
                }
              </button>
            </div>
          </div>

          <button class="btn btn-lime submit-btn" type="submit" [disabled]="loginForm.invalid || submitting()">
            <span>{{ submitting() ? 'Autenticando...' : 'Entrar no VOLT.FIT' }}</span>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>

          <div class="demo-box">
            <span class="eyebrow">Acesso rápido (Demo)</span>
            <div class="demo-grid">
              <button type="button" class="demo-chip" (click)="fillDemo('admin')">
                <span class="chip-icon lime">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                  </svg>
                </span>
                <div>
                  <strong>Admin</strong>
                  <small>Painel &amp; aprovações</small>
                </div>
              </button>
              <button type="button" class="demo-chip" (click)="fillDemo('user')">
                <span class="chip-icon">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
                  </svg>
                </span>
                <div>
                  <strong>Atleta</strong>
                  <small>Treinos &amp; Epley</small>
                </div>
              </button>
            </div>
          </div>
        </form>
      } @else {
        <form [formGroup]="requestForm" (ngSubmit)="onRequestAccount()" class="card card-glass form-stack animate-in delay-2">
          <div class="field">
            <label for="req-name">Nome completo</label>
            <input id="req-name" class="input" type="text" formControlName="name" placeholder="Como quer ser chamado" />
          </div>

          <div class="field">
            <label for="req-email">E-mail</label>
            <input id="req-email" class="input" type="email" formControlName="email" placeholder="seu@email.com" />
          </div>

          <div class="field">
            <label for="req-pass">Senha desejada</label>
            <input id="req-pass" class="input" type="password" formControlName="password" placeholder="Mínimo 6 caracteres" />
          </div>

          <div class="field">
            <label for="req-goal">Objetivo principal</label>
            <select id="req-goal" class="select" formControlName="goal">
              <option value="Hipertrofia">Hipertrofia</option>
              <option value="Força">Força</option>
              <option value="Condicionamento">Condicionamento</option>
            </select>
          </div>

          <button class="btn btn-lime submit-btn" type="submit" [disabled]="requestForm.invalid || submitting()">
            <span>{{ submitting() ? 'Enviando solicitação...' : 'Solicitar criação de conta' }}</span>
          </button>

          <p class="hint">
            O administrador receberá um alerta imediato no aplicativo e por e-mail para aprovar o seu acesso.
          </p>
        </form>
      }

      <footer class="auth-foot animate-in delay-3">
        <span>Motor Epley 1RM</span>
        <span>•</span>
        <span>PWA Offline</span>
        <span>•</span>
        <span>JWT RBAC</span>
      </footer>
    </section>
  `,
  styles: [`
    .auth-wrap {
      position: relative;
      padding: 28px 20px 32px;
      display: flex;
      flex-direction: column;
      gap: 20px;
      min-height: 100dvh;
      justify-content: center;
      overflow: hidden;
    }
    .ambient-orb {
      position: absolute;
      top: -120px;
      left: 50%;
      transform: translateX(-50%);
      width: 340px;
      height: 340px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(184, 255, 0, 0.22) 0%, rgba(184, 255, 0, 0) 70%);
      filter: blur(28px);
      pointer-events: none;
    }
    .brand {
      position: relative;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }
    .logo-mark {
      width: 56px;
      height: 56px;
      border-radius: 18px;
      background: var(--lime);
      color: #070709;
      display: grid;
      place-items: center;
      margin-bottom: 8px;
      box-shadow: 0 0 36px rgba(184, 255, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.5);
    }
    .brand h1 {
      font-size: 2.2rem;
      font-weight: 800;
      letter-spacing: -0.05em;
      line-height: 1;
    }
    .brand h1 span { color: var(--lime); }
    .brand p {
      color: var(--muted);
      font-size: 0.85rem;
      max-width: 310px;
      line-height: 1.45;
      margin-top: 2px;
    }
    .segmented {
      position: relative;
      display: grid;
      grid-template-columns: 1fr 1fr;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 4px;
    }
    .segmented .slider {
      position: absolute;
      top: 4px;
      left: 4px;
      width: calc(50% - 4px);
      height: calc(100% - 8px);
      border-radius: 10px;
      background: var(--lime);
      box-shadow: 0 2px 14px rgba(184, 255, 0, 0.28);
      transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .segmented .slider.right { transform: translateX(100%); }
    .segmented button {
      position: relative;
      z-index: 1;
      border: none;
      background: transparent;
      color: var(--muted);
      padding: 10px;
      font-family: var(--font-sans);
      font-weight: 700;
      font-size: 0.86rem;
      cursor: pointer;
      transition: color 0.2s ease;
    }
    .segmented button.active { color: #070709; }
    .form-stack {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 15px;
    }
    .field { display: flex; flex-direction: column; gap: 6px; }
    .field label { font-size: 0.78rem; font-weight: 600; color: var(--text-soft); }
    .input-icon { position: relative; display: flex; align-items: center; }
    .input-icon > svg { position: absolute; left: 13px; color: var(--muted); pointer-events: none; }
    .input.with-icon { padding-left: 38px; }
    .input.with-right { padding-right: 40px; }
    .eye-btn {
      position: absolute;
      right: 8px;
      background: transparent;
      border: none;
      color: var(--muted);
      padding: 6px;
      cursor: pointer;
      display: grid;
      place-items: center;
      border-radius: 8px;
    }
    .eye-btn:hover { color: var(--text); }
    .submit-btn { width: 100%; padding: 13px 18px; margin-top: 2px; }
    .alert {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 12px;
      font-size: 0.83rem;
      line-height: 1.45;
    }
    .alert svg { flex-shrink: 0; margin-top: 1px; }
    .alert.ok { background: var(--lime-dim); color: var(--lime); border: 1px solid var(--lime-border); }
    .alert.err { background: var(--danger-dim); color: var(--danger); border: 1px solid rgba(255, 77, 94, 0.35); }
    .demo-box {
      border-top: 1px solid var(--border);
      padding-top: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .demo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .demo-chip {
      display: flex;
      align-items: center;
      gap: 10px;
      text-align: left;
      padding: 10px;
      border-radius: 12px;
      background: var(--bg-elevated);
      border: 1px solid var(--border);
      color: var(--text);
      cursor: pointer;
      transition: border-color 0.18s ease, transform 0.14s ease, background 0.18s ease;
    }
    .demo-chip:hover { border-color: var(--lime-border); background: var(--surface-2); }
    .demo-chip:active { transform: scale(0.97); }
    .demo-chip strong { display: block; font-size: 0.8rem; }
    .demo-chip small { display: block; font-size: 0.68rem; color: var(--muted); }
    .chip-icon {
      width: 30px;
      height: 30px;
      border-radius: 9px;
      background: var(--surface-2);
      color: var(--text-soft);
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .chip-icon.lime { background: var(--lime-dim); color: var(--lime); }
    .hint { color: var(--muted); font-size: 0.77rem; text-align: center; line-height: 1.45; }
    .auth-foot {
      display: flex;
      justify-content: center;
      gap: 8px;
      font-size: 0.72rem;
      color: var(--muted);
      font-weight: 600;
    }
  `],
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  mode = signal<'login' | 'request'>('login');
  submitting = signal(false);
  showPass = signal(false);
  feedback = signal<{ ok: boolean; text: string } | null>(null);

  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(4)]],
  });

  requestForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    goal: ['Hipertrofia', Validators.required],
  });

  setMode(m: 'login' | 'request'): void {
    this.mode.set(m);
    this.feedback.set(null);
  }

  fillDemo(type: 'admin' | 'user'): void {
    this.loginForm.setValue(
      type === 'admin'
        ? { email: 'admin@voltfit.app', password: 'admin123' }
        : { email: 'atleta@voltfit.app', password: '123456' }
    );
  }

  async onLogin(): Promise<void> {
    this.submitting.set(true);
    this.feedback.set(null);
    const { email, password } = this.loginForm.getRawValue();
    const res = await this.auth.login(email, password);
    this.submitting.set(false);
    if (!res.ok) {
      this.feedback.set({ ok: false, text: res.error || 'Erro ao entrar.' });
      return;
    }
    this.router.navigateByUrl(this.auth.isAdmin() ? '/app/admin' : '/app/hoje');
  }

  async onRequestAccount(): Promise<void> {
    this.submitting.set(true);
    const res = await this.auth.requestAccount(this.requestForm.getRawValue());
    this.submitting.set(false);
    this.feedback.set({ ok: res.ok, text: res.message });
    if (res.ok) {
      this.requestForm.reset({ name: '', email: '', password: '', goal: 'Hipertrofia' });
    }
  }
}
