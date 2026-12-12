import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthService } from "../services/auth-service";

export const guestGuard: CanActivateFn = () => {
  const _authService = inject(AuthService);
  const _router = inject(Router);
  if (!_authService.isLoggedIn) {
    return true;
  }
  return _router.createUrlTree([_authService.isAdmin ? "/admin" : "/home"]);
};
