import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AppNotification } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private readonly API = '/api/admin/notifications';

  private _notifications = signal<AppNotification[]>([]);
  private _loading = signal(false);

  readonly notifications = this._notifications.asReadonly();
  readonly loading = this._loading.asReadonly();

  readonly unreadAdminCount = computed(
    () => this._notifications().filter((n) => !n.read).length
  );

  async loadAdminNotifications(): Promise<void> {
    this._loading.set(true);
    try {
      const list = await firstValueFrom(this.http.get<AppNotification[]>(this.API));
      this._notifications.set(list);
    } finally {
      this._loading.set(false);
    }
  }

  async markAllAdminRead(): Promise<void> {
    await firstValueFrom(this.http.patch<void>(`${this.API}/read-all`, {}));
    this._notifications.update((list) => list.map((n) => ({ ...n, read: true })));
  }

  clear(): void {
    this._notifications.set([]);
  }
}
