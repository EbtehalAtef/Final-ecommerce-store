import { Injectable, signal } from "@angular/core";

export type Lang = "en" | "ar";
export const LANG_STORAGE_KEY = "store-lang";
export const LANG_EVENT = "store-lang-change";

/**
 * Hand-rolled language layer: no extra libraries, one dictionary, one switch.
 * The English string is the key, so a missing entry falls back to English.
 */
@Injectable({ providedIn: "root" })
export class I18nService {
  readonly lang = signal<Lang>("en");

  constructor() {
    this.apply(this.read(), false);
    window.addEventListener(LANG_EVENT, (event: Event) => {
      const detail = (event as CustomEvent).detail;
      this.apply(detail === "ar" ? "ar" : "en", false);
    });
  }

  get isArabic(): boolean {
    return this.lang() === "ar";
  }

  set(lang: Lang): void {
    this.apply(lang, true);
  }

  toggle(): void {
    this.set(this.lang() === "ar" ? "en" : "ar");
  }

  private read(): Lang {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) === "ar" ? "ar" : "en";
    } catch {
      return "en";
    }
  }

  private apply(lang: Lang, persist: boolean): void {
    this.lang.set(lang);
    const root = document.documentElement;
    root.setAttribute("lang", lang);
    root.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    if (persist) {
      try {
        localStorage.setItem(LANG_STORAGE_KEY, lang);
      } catch {}
      window.dispatchEvent(
        new CustomEvent(LANG_EVENT, { detail: lang }),
      );
    }
  }
}
