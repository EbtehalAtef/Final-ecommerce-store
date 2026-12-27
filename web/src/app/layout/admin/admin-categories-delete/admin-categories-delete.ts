import { Component } from "@angular/core";
import { ConfirmDelete } from "../../../shared/confirm-delete/confirm-delete";
import { ICategory } from "../../../core/models/category.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ConfirmDelete],
  selector: "app-admin-categories-delete",
  templateUrl: "./admin-categories-delete.html",
})
export class AdminCategoriesDelete {
  parentLabel = "Main";

  onLoaded(row: { record: ICategory; list: ICategory[] }) {
    const parent = row.record.parent
      ? row.list.find((item) => item._id == row.record.parent)
      : null;
    this.parentLabel = row.record.parent
      ? parent
        ? "Sub category of " + parent.name
        : "Sub category"
      : "Main";
  }
}
