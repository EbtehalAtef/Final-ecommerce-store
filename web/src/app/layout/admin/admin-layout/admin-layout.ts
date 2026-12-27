import { Component, inject } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { AuthService } from "../../../core/services/auth-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterOutlet, RouterLink, RouterLinkActive],
  selector: "app-admin-layout",
  templateUrl: "./admin-layout.html",
})
export class AdminLayout {
  auth = inject(AuthService);
}
