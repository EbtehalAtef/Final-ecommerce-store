import { Component, Input } from "@angular/core";

@Component({
  selector: "app-empty-state",
  template: `
    <div class="empty-state text-center text-muted py-4">
      <p class="mb-1">{{ message }}</p>
      @if (hint) {
        <p class="small mb-0">{{ hint }}</p>
      }
    </div>
  `,
})
export class EmptyState {
  @Input() message = "Nothing to show yet.";
  @Input() hint = "";
}
