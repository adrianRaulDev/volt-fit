import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  AccountRequest,
  LoginResponse,
  MailSettings,
  UpdateMailSettingsPayload,
  User,
  UserRole,
} from '../models/auth.model';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../interceptors/jwt.interceptor';
import { NotificationService } from './notification.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private notifier = inject(NotificationService);

  private _currentUser = signal<User | null>(this.restoreSessionUser());
  private _users = signal<User[]>([]);
  private _requests = signal<AccountRequest[]>([]);
  private _mailSettings = signal<MailSettings | null>(null);
  private _adminLoading = signal(false);

  readonly currentUser = this._currentUser.asReadonly();
  readonly users = this._users.asReadonly();
  readonly requests = this._requests.asReadonly();
  readonly mailSettings = this._mailSettings.asReadonly();
  readonly adminLoading = this._adminLoading.asReadonly();

  readonly isAuthenticated = computed(
    () => this._currentUser() !== null && !!localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  readonly isAdmin = computed(() => this._currentUser()?.role === 'ADMIN');
  readonly pendingRequests = computed(() =>
    this._requests().filter((r) => r.status === 'PENDING')
  );

  constructor() {
    if (this.isAdmin() && this.isAuthenticated()) {
      void this.loadAdminData();
    }
  }

  async login(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await firstValueFrom(
        this.http.post<LoginResponse>('/api/auth/login', {
          email: email.trim().toLowerCase(),
          password,
        })
      );

      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      this._currentUser.set(res.user);

      if (res.user.role === 'ADMIN') {
        void this.loadAdminData();
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.extractError(err, 'Não foi possível autenticar.') };
    }
  }

  logout(): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    this._currentUser.set(null);
    this._users.set([]);
    this._requests.set([]);
    this._mailSettings.set(null);
    this.notifier.clear();
    this.router.navigateByUrl('/login');
  }

  async requestAccount(input: {
    name: string;
    email: string;
    password: string;
    goal: string;
  }): Promise<{ ok: boolean; message: string }> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ requestId: string; message: string }>(
          '/api/auth/request-account',
          input
        )
      );
      return { ok: true, message: res.message };
    } catch (err) {
      return {
        ok: false,
        message: this.extractError(err, 'Erro ao enviar solicitação de conta.'),
      };
    }
  }

  async loadAdminData(): Promise<void> {
    if (!this.isAdmin()) return;
    this._adminLoading.set(true);
    try {
      const [requests, users] = await Promise.all([
        firstValueFrom(this.http.get<AccountRequest[]>('/api/admin/requests')),
        firstValueFrom(this.http.get<User[]>('/api/admin/users')),
        this.notifier.loadAdminNotifications(),
      ]);
      this._requests.set(requests);
      this._users.set(users);
    } finally {
      this._adminLoading.set(false);
    }
  }

  async approveRequest(requestId: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const created = await firstValueFrom(
        this.http.post<User>(`/api/admin/requests/${requestId}/approve`, {})
      );
      this._users.update((list) => [created, ...list]);
      this._requests.update((list) =>
        list.map((r) => (r.id === requestId ? { ...r, status: 'APPROVED' } : r))
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.extractError(err, 'Erro ao aprovar solicitação.') };
    }
  }

  async rejectRequest(
    requestId: string,
    reason?: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const updated = await firstValueFrom(
        this.http.post<AccountRequest>(`/api/admin/requests/${requestId}/reject`, {
          reason: reason?.trim() || undefined,
        })
      );
      this._requests.update((list) =>
        list.map((r) => (r.id === requestId ? updated : r))
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.extractError(err, 'Erro ao recusar solicitação.') };
    }
  }

  async createUserByAdmin(input: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    goal?: string;
  }): Promise<{ ok: boolean; error?: string }> {
    try {
      const created = await firstValueFrom(
        this.http.post<User>('/api/admin/users', input)
      );
      this._users.update((list) => [created, ...list]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.extractError(err, 'Erro ao criar usuário.') };
    }
  }

  async toggleUserActive(userId: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const updated = await firstValueFrom(
        this.http.patch<User>(`/api/admin/users/${userId}/toggle-active`, {})
      );
      this._users.update((list) => list.map((u) => (u.id === userId ? updated : u)));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: this.extractError(err, 'Erro ao alterar status da conta.') };
    }
  }

  async loadMailSettings(): Promise<MailSettings | null> {
    if (!this.isAdmin()) return null;
    try {
      const cfg = await firstValueFrom(
        this.http.get<MailSettings>('/api/admin/mail-settings')
      );
      this._mailSettings.set(cfg);
      return cfg;
    } catch {
      return null;
    }
  }

  async saveMailSettings(
    payload: UpdateMailSettingsPayload
  ): Promise<{ ok: boolean; data?: MailSettings; error?: string }> {
    try {
      const saved = await firstValueFrom(
        this.http.put<MailSettings>('/api/admin/mail-settings', payload)
      );
      this._mailSettings.set(saved);
      return { ok: true, data: saved };
    } catch (err) {
      return { ok: false, error: this.extractError(err, 'Erro ao salvar configurações de e-mail.') };
    }
  }

  async sendTestEmail(targetEmail?: string): Promise<{ ok: boolean; message: string }> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ message: string }>('/api/admin/mail-settings/test', {
          targetEmail: targetEmail?.trim() || undefined,
        })
      );
      return { ok: true, message: res.message };
    } catch (err) {
      return {
        ok: false,
        message: this.extractError(err, 'Não foi possível enviar o e-mail de teste.'),
      };
    }
  }

  updateSessionWeeklyGoal(goal: number): void {
    const curr = this._currentUser();
    if (!curr) return;
    const updated = { ...curr, weeklyGoal: goal };
    this._currentUser.set(updated);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
  }

  private restoreSessionUser(): User | null {
    try {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return token && raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) return 'API indisponível. Verifique se o back-end está ativo.';
      return err.error?.error || err.error?.message || fallback;
    }
    return fallback;
  }
}
