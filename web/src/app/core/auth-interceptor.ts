import {
  HttpContextToken,
  HttpContext,
  HttpErrorResponse,
  HttpInterceptorFn,
} from "@angular/common/http";
import { inject } from "@angular/core";
import { catchError, switchMap, throwError } from "rxjs";
import { AuthService } from "./services/auth-service";

const RETRIED = new HttpContextToken<boolean>(() => false);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.accessToken;
  const cloned = token
    ? req.clone({ setHeaders: { Authorization: "Bearer " + token } })
    : req;
  return next(cloned).pipe(
    catchError((err: HttpErrorResponse) => {
      const isAuthCall =
        /\/auth\/(login|refresh|logout|forgot-password|reset-password)(\?|$)/.test(
          req.url,
        );
      if (
        err.status !== 401 ||
        isAuthCall ||
        req.context.get(RETRIED) ||
        !auth.isLoggedIn
      ) {
        return throwError(() => err);
      }
      return auth.refreshToken().pipe(
        switchMap((newToken) => {
          if (!newToken) {
            auth.sessionEnded();
            return throwError(() => err);
          }
          return next(
            req.clone({
              setHeaders: { Authorization: "Bearer " + newToken },
              context: new HttpContext().set(RETRIED, true),
            }),
          );
        }),
      );
    }),
  );
};
