import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthService } from "../services/auth-service";

export const guestGuard: CanActivateFn = (route) => {
  const _authService = inject(AuthService);
  const _router = inject(Router);
  if (!_authService.isLoggedIn) {
    return true;
  }
  // the login page still has something to say: a changed password, or a new
  // account waiting for its email to be confirmed
  const query = route.queryParamMap;
  if (query.get("changed") || query.get("registered")) {
    return true;
  }
  return _router.createUrlTree([_authService.isAdmin ? "/admin" : "/home"]);
};
