import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from "@angular/core";
import { TitleStrategy, provideRouter } from "@angular/router";
import { StoreTitleStrategy } from "./core/store-title-strategy";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { authInterceptor } from "./core/auth-interceptor";
import { errorHandlerInterceptor } from "./core/error-handler-interceptor";
import { routes } from "./app.routes";
import { AuthService } from "./core/services/auth-service";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: StoreTitleStrategy },
    provideHttpClient(
      withInterceptors([errorHandlerInterceptor, authInterceptor]),
    ),
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ],
};
