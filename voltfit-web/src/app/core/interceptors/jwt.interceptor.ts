import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

export const TOKEN_STORAGE_KEY = 'voltfit_jwt_token_v1';
export const USER_STORAGE_KEY = 'voltfit_session_user_v1';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const isAuthEndpoint = req.url.startsWith('/api/auth/');

  const cloned =
    token && !isAuthEndpoint
      ? req.clone({
          setHeaders: { Authorization: `Bearer ${token}` },
        })
      : req;

  return next(cloned).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isAuthEndpoint) {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
        router.navigateByUrl('/login');
      }
      return throwError(() => err);
    })
  );
};
