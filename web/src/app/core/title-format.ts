import { DICTIONARY } from "./i18n/dictionary";

/**
 * Turns a route's plain label into the tab title: the store's own name at the
 * end, the label in the page language, and the admin pages marked as admin.
 * Kept as a plain function so the title strategy and the SEO service can share
 * it without either one depending on the other.
 */
export function composeTitle(raw: string, brand: string, lang: string): string {
  const name = brand || "Moda Store";
  let label = (raw || "").trim();
  // a page may hand over "<store> - <page>"; the brand goes at the end, once
  for (const head of [name + " - ", name + " — "]) {
    if (label.startsWith(head)) {
      label = label.slice(head.length).trim();
    }
  }
  for (const tail of [" — " + name + " Admin", " — " + name]) {
    if (label.endsWith(tail)) {
      label = label.slice(0, -tail.length).trim();
    }
  }
  let admin = false;
  if (label.endsWith(" - Admin")) {
    admin = true;
    label = label.slice(0, -8).trim();
  } else if (label.endsWith(" - Store")) {
    label = label.slice(0, -8).trim();
  }
  if (!label) {
    label = "Home";
  }
  if (lang == "ar") {
    const entry = DICTIONARY[label];
    if (entry && entry.ar) {
      label = entry.ar;
    }
  }
  return admin ? label + " — " + name + " Admin" : label + " — " + name;
}
