import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-unauthorized",
  styleUrl: "./unauthorized.css",
  templateUrl: "./unauthorized.html",
})
export class Unauthorized {}
