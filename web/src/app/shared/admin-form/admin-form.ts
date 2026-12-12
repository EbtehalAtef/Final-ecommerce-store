import { Component, Input } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  imports: [RouterLink],
  selector: "app-admin-form",
  template: `
    <div class="d-flex align-items-center justify-content-between mb-3">
      <h3 class="mb-0">{{ title }}</h3>
      <a class="btn btn-outline-secondary" [routerLink]="listPath"
        >Back to the list</a
      >
    </div>
    @if (message) {
      <div class="alert alert-danger" role="alert">{{ message }}</div>
    }
    @if (success) {
      <div class="alert alert-success" role="status">{{ success }}</div>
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
