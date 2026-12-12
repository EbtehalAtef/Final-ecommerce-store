import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from "@angular/core";
import { provideRouter } from "@angular/router";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { authInterceptor } from "./core/auth-interceptor";
import { errorHandlerInterceptor } from "./core/error-handler-interceptor";
import { routes } from "./app.routes";
import { AuthService } from "./core/services/auth-service";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([errorHandlerInterceptor, authInterceptor]),
    ),
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
