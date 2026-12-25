import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-notfound",
  styleUrl: "./notfound.css",
  templateUrl: "./notfound.html",
})
export class Notfound {}
