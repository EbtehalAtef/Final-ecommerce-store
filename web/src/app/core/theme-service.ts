import { Service, signal } from "@angular/core";

export type StoreTheme = "summer" | "winter";
export const THEME_EVENT = "store-season-change";

/**
 * Reads the season theme that the switcher puts on <html data-season> and
 * keeps it in a signal, so the pages that change with the theme re-render.
 */
@Service()
export class ThemeService {
  readonly theme = signal<StoreTheme>("summer");

  constructor() {
    this.read();
    window.addEventListener(THEME_EVENT, () => this.read());
  }

  private read(): void {
    const value = document.documentElement.getAttribute("data-season");
    this.theme.set(value === "winter" ? "winter" : "summer");
  }
}
