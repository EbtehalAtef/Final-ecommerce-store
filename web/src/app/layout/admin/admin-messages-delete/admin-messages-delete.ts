import { Component } from "@angular/core";
import { ConfirmDelete } from "../../../shared/confirm-delete/confirm-delete";
import { cairoDate } from "../../../core/date";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ConfirmDelete],
  selector: "app-admin-messages-delete",
  templateUrl: "./admin-messages-delete.html",
})
export class AdminMessagesDelete {
  cairoDate = cairoDate;
}
