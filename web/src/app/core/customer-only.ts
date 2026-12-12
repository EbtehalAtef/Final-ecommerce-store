import { HttpContext, HttpContextToken } from "@angular/common/http";

export const CUSTOMER_ONLY = new HttpContextToken<boolean>(() => false);

export function customerOnly() {
  return new HttpContext().set(CUSTOMER_ONLY, true);
}
