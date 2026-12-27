import { Component, EventEmitter, Input, Output } from "@angular/core";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  selector: "app-pager",
  imports: [TPipe],
  template: `
    @if (pages > 1) {
      <div class="d-flex align-items-center gap-2 my-3">
        <button
          class="btn btn-sm btn-outline-secondary"
          [disabled]="page <= 1"
          (click)="go(page - 1)"
          [attr.aria-label]="'Previous page' | t"
        >
          {{ 'Previous' | t }}
        </button>
        <span aria-live="polite">{{
            'Page {page} of {pages}' | t: { page: page, pages: pages }
          }}</span>
        <button
          class="btn btn-sm btn-outline-secondary"
          [disabled]="page >= pages"
          (click)="go(page + 1)"
          [attr.aria-label]="'Next page' | t"
        >
          {{ 'Next' | t }}
        </button>
      </div>
    }
  `,
})
export class Pager {
  @Input() page = 1;
  @Input() pages = 1;
  @Output() pageChange: EventEmitter<number> = new EventEmitter<number>();

  go(n: number) {
    this.pageChange.emit(n);
  }
}
