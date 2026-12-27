import { Component, Input } from "@angular/core";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  selector: "app-empty-state",
  imports: [TPipe],
  template: `
    <div class="empty-state text-center text-muted py-4">
      <p class="mb-1">{{ message | t }}</p>
      @if (hint) {
        <p class="small mb-0">{{ hint | t }}</p>
      }
    </div>
  `,
})
export class EmptyState {
  @Input() message = "Nothing to show yet.";
  @Input() hint = "";
}
