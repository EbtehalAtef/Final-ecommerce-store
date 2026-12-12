import { AbstractControl, ValidationErrors } from "@angular/forms";

export const PHONE_LOCAL = /^0?1[0125][0-9]{8}$/;
export const PHONE_INTERNATIONAL = /^\+?[1-9][0-9]{7,14}$/;

export const phoneProblem = (value: string | null | undefined): string => {
  if (!value || !value.trim()) {
    return "phone is required";
  }
  const clean = value.trim().replace(/[\s()-]/g, "");
  if (PHONE_LOCAL.test(clean) || PHONE_INTERNATIONAL.test(clean)) {
    return "";
  }
  return "phone must be an Egyptian number like 01012345678 or an international one like +201012345678";
};

export const phoneValidator = (
  control: AbstractControl,
): ValidationErrors | null => {
  if (!control.value) {
    return null;
  }
  return phoneProblem(control.value) ? { phone: true } : null;
};

export const requiredPhoneValidator = (
  control: AbstractControl,
): ValidationErrors | null => {
  if (!control.value || !String(control.value).trim()) {
    return { required: true };
  }
  return phoneProblem(control.value) ? { phone: true } : null;
};
