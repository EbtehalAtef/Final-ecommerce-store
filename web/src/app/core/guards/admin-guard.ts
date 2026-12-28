import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthService } from "../services/auth-service";

export const adminGuard: CanActivateFn = () => {
  const _authService = inject(AuthService);
  const _router = inject(Router);
  if (!_authService.isLoggedIn) {
    return _router.createUrlTree(["/login"], {
      queryParams: { returnUrl: "/admin" },
    });
  }
  if (!_authService.isAdmin) {
    return _router.createUrlTree(["/unauthorized"]);
  }
  return true;
};

export const ownerGuard: CanActivateFn = () => {
  const _authService = inject(AuthService);
  const _router = inject(Router);
  if (!_authService.isLoggedIn) {
    return _router.createUrlTree(["/login"], {
      queryParams: { returnUrl: "/admin/staff" },
    });
  }
  if (!_authService.isOwner) {
    return _router.createUrlTree(["/unauthorized"]);
  }
  return true;
};

export const permissionGuard = (permission: string): CanActivateFn => {
  return () => {
    const _authService = inject(AuthService);
    const _router = inject(Router);
    if (!_authService.isLoggedIn) {
      return _router.createUrlTree(["/login"], {
        queryParams: { returnUrl: "/admin" },
      });
    }
    if (!_authService.can(permission)) {
      return _router.createUrlTree(["/unauthorized"]);
    }
    return true;
  };
};
