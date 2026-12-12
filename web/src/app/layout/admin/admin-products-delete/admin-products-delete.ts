import { Component } from "@angular/core";
import { environment } from "../../../../environments/environment";
import { ConfirmDelete } from "../../../shared/confirm-delete/confirm-delete";

@Component({
  imports: [ConfirmDelete],
  selector: "app-admin-products-delete",
  templateUrl: "./admin-products-delete.html",
})
export class AdminProductsDelete {
  staticURL = environment.filesURL;
}
