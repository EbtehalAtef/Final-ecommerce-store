import { HttpInterceptorFn } from "@angular/common/http";
import { inject } from "@angular/core";
import { catchError, throwError } from "rxjs";
import { Router } from "@angular/router";
import { AuthService } from "./services/auth-service";
import { CUSTOMER_ONLY } from "./customer-only";

export const errorHandlerInterceptor: HttpInterceptorFn = (req, next) => {
  const _authService = inject(AuthService);
  const _router = inject(Router);
  const isAuthCall =
    /\/auth\/(login|refresh|logout|forgot-password|reset-password)(\?|$)/.test(
      req.url,
    );

  return next(req).pipe(
    catchError((error) => {
      if (!isAuthCall) {
        if (error.status === 401) {
          _authService.sessionEnded();
          _router.navigate(["/login"]);
        } else if (error.status === 403) {
          if (!req.context.get(CUSTOMER_ONLY)) {
            _router.navigate(["/unauthorized"]);
          }
        }
      }
      return throwError(() => error);
    }),
  );
};
