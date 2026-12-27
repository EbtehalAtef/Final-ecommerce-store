import { Component } from "@angular/core";
import { ConfirmDelete } from "../../../shared/confirm-delete/confirm-delete";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ConfirmDelete],
  selector: "app-admin-faq-delete",
  templateUrl: "./admin-faq-delete.html",
})
export class AdminFaqDelete {}
