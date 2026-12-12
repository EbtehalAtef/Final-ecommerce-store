import { Component, inject } from "@angular/core";
import { RouterOutlet } from "@angular/router";
import { SeoService } from "./core/seo-service";

@Component({
  imports: [RouterOutlet],
  selector: "app-root",
  styleUrl: "./app.css",
  templateUrl: "./app.html",
})
export class App {
  private _seo = inject(SeoService);
}
