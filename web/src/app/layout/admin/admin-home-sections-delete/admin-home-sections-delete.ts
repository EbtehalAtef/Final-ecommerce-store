import { Component } from "@angular/core";
import { ConfirmDelete } from "../../../shared/confirm-delete/confirm-delete";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ConfirmDelete],
  selector: "app-admin-home-sections-delete",
  templateUrl: "./admin-home-sections-delete.html",
})
export class AdminHomeSectionsDelete {}
