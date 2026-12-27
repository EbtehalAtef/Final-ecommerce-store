import { Component } from "@angular/core";
import { environment } from "../../../../environments/environment";
import { ConfirmDelete } from "../../../shared/confirm-delete/confirm-delete";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ConfirmDelete],
  selector: "app-admin-products-delete",
  templateUrl: "./admin-products-delete.html",
})
export class AdminProductsDelete {
  staticURL = environment.filesURL;
}
