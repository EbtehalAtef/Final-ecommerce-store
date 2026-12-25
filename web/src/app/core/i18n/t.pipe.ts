import { inject, Pipe, PipeTransform } from "@angular/core";
import { I18nService } from "./i18n.service";
import { DICTIONARY } from "./dictionary";

/** {{ 'Home' | t }}  — impure so it re-renders when the language changes. */
@Pipe({ name: "t", standalone: true, pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18nService);

  transform(
    key: string,
    params?: Record<string, string | number | null | undefined>,
  ): string {
    // touch the signal so Angular re-runs the pipe when the language flips
    const lang = this.i18n.lang();
    const entry = DICTIONARY[key];
    let text = entry ? (lang === "ar" ? entry.ar : key) : key;
    if (params) {
      for (const name of Object.keys(params)) {
        text = text.split("{" + name + "}").join(String(params[name] ?? ""));
      }
    }
    return text;
  }
}
