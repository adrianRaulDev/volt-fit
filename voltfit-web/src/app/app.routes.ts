import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./features/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'hoje' },
      { path: 'hoje', loadComponent: () => import('./features/shell/today.component').then((m) => m.TodayComponent) },
      { path: 'agenda', loadComponent: () => import('./features/shell/schedule.component').then((m) => m.ScheduleComponent) },
      { path: 'treinos', loadComponent: () => import('./features/shell/workouts.component').then((m) => m.WorkoutsComponent) },
      { path: 'evolucao', loadComponent: () => import('./features/shell/progress.component').then((m) => m.ProgressComponent) },
      { path: 'ajustes', loadComponent: () => import('./features/shell/settings.component').then((m) => m.SettingsComponent) },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/admin-panel.component').then((m) => m.AdminPanelComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
