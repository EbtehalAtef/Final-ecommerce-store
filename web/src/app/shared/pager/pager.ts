import { Component, EventEmitter, Input, Output } from "@angular/core";

@Component({
  selector: "app-pager",
  template: `
    @if (pages > 1) {
      <div class="d-flex align-items-center gap-2 my-3">
        <button
          class="btn btn-sm btn-outline-secondary"
          [disabled]="page <= 1"
          (click)="go(page - 1)"
          aria-label="Previous page"
        >
          Previous
        </button>
        <span aria-live="polite">Page {{ page }} of {{ pages }}</span>
        <button
          class="btn btn-sm btn-outline-secondary"
          [disabled]="page >= pages"
          (click)="go(page + 1)"
          aria-label="Next page"
        >
          Next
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
