import { Component, Input } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [RouterLink, TPipe],
  selector: "app-admin-form",
  template: `
    <div class="d-flex align-items-center justify-content-between mb-3">
      <h3 class="mb-0">{{ title | t }}</h3>
      <a class="btn btn-outline-secondary" [routerLink]="listPath">{{
        "Back to the list" | t
      }}</a>
    </div>
    @if (message) {
      <div class="alert alert-danger" role="alert">{{ message | t }}</div>
    }
    @if (success) {
      <div class="alert alert-success" role="status">{{ success | t }}</div>
    }
    <ng-content></ng-content>
  `,
})
export class AdminForm {
  @Input({ required: true }) title!: string;
  @Input({ required: true }) listPath!: string;
  @Input() message = "";
  @Input() success = "";
}
