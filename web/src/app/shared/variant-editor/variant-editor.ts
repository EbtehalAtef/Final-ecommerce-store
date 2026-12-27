import { Component, EventEmitter, Input, Output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { TPipe } from "../../core/i18n/t.pipe";

export interface IVariantRow {
  size: string;
  color: string;
  sku: string;
  stock: string;
}

@Component({
  imports: [FormsModule, TPipe],
  selector: "app-variant-editor",
  template: `
    <div class="border rounded p-3 mb-3">
      <h5 class="mb-1">{{ "Sizes and colours" | t }}</h5>
      <p class="text-muted small">
        {{
          "When a product has sizes or colours, its stock is the stock of every row. Leave the rows empty for a product without sizes."
            | t
        }}
      </p>
      @if (rows.length > 0) {
        <div class="table-responsive">
          <table class="table table-sm align-middle mb-2">
            <thead>
              <tr>
                <th>{{ "Size" | t }}</th>
                <th>{{ "Colour" | t }}</th>
                <th>{{ "SKU" | t }}</th>
                <th>{{ "Stock" | t }}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows; track $index) {
                <tr>
                  <td>
                    <input
                      class="form-control form-control-sm"
                      maxlength="20"
                      [(ngModel)]="row.size"
                      [ngModelOptions]="{ standalone: true }"
                      [attr.placeholder]="'Size (M, L, 42)' | t"
                      [attr.aria-label]="'Size (M, L, 42)' | t"
                    />
                  </td>
                  <td>
                    <input
                      class="form-control form-control-sm"
                      maxlength="30"
                      [(ngModel)]="row.color"
                      [ngModelOptions]="{ standalone: true }"
                      [attr.placeholder]="'Colour (Black, Beige)' | t"
                      [attr.aria-label]="'Colour (Black, Beige)' | t"
                    />
                  </td>
                  <td>
                    <input
                      class="form-control form-control-sm"
                      maxlength="40"
                      [(ngModel)]="row.sku"
                      [ngModelOptions]="{ standalone: true }"
                      [attr.placeholder]="'SKU' | t"
                      [attr.aria-label]="'SKU' | t"
                    />
                  </td>
                  <td style="min-width: 92px">
                    <input
                      class="form-control form-control-sm"
                      type="number"
                      min="0"
                      style="min-width: 76px"
                      [(ngModel)]="row.stock"
                      [ngModelOptions]="{ standalone: true }"
                      [attr.placeholder]="'Stock' | t"
                      [attr.aria-label]="'Stock of this row' | t"
                    />
                  </td>
                  <td>
                    <button
                      class="btn btn-sm btn-outline-danger"
                      type="button"
                      (click)="removeRow($index)"
                    >
                      {{ "Remove" | t }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
      <button
        class="btn btn-outline-secondary btn-sm"
        type="button"
        (click)="addRow()"
      >
        {{ "Add a size or a colour row" | t }}
      </button>
    </div>
  `,
})
export class VariantEditor {
  @Input() rows: IVariantRow[] = [];
  @Output() rowsChange = new EventEmitter<IVariantRow[]>();

  addRow() {
    this.rows = [...this.rows, { size: "", color: "", sku: "", stock: "" }];
    this.rowsChange.emit(this.rows);
  }

  removeRow(index: number) {
    this.rows = this.rows.filter((_row, at) => at != index);
    this.rowsChange.emit(this.rows);
  }
}
