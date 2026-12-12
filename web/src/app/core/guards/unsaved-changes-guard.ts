import { CanDeactivateFn } from "@angular/router";

const formOf = (component: any) => {
  if (!component) {
    return null;
  }
  for (const name of [
    "form",
    "productForm",
    "categoryForm",
    "faqForm",
    "socialForm",
    "sectionForm",
    "pageForm",
    "settingsForm",
  ]) {
    if (component[name] && typeof component[name].dirty === "boolean") {
      return component[name];
    }
  }
  return null;
};

export const unsavedChangesGuard: CanDeactivateFn<unknown> = (component) => {
  const form = formOf(component);
  if (form && form.dirty) {
    return confirm(
      "You have changes that were not saved. Leave this page anyway?",
    );
  }
  return true;
};
