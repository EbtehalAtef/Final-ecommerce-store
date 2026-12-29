import { Component, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { SeoService } from "./core/seo-service";
import { VisitTracker } from "./core/visit-tracker";
import { BrowserNotifications } from "./core/browser-notifications";

@Component({
  imports: [RouterOutlet],
  selector: "app-root",
  styleUrl: "./app.css",
  templateUrl: "./app.html",
})
export class App {
  private _seo = inject(SeoService);
  private _visits = inject(VisitTracker);
  private _notes = inject(BrowserNotifications);

  constructor() {
    this._visits.start();
    this._notes.start();
  }
}
