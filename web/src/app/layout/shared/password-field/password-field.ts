import {
  Component,
  ElementRef,
  Input,
  ViewChild,
  forwardRef,
  signal,
} from "@angular/core";
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from "@angular/forms";
import { TPipe } from "../../../core/i18n/t.pipe";

/**
 * One password box with the eye button. Use it anywhere a password is typed:
 * it works with formControlName or [(ngModel)] like a plain input, keeps the
 * typed text and the cursor where they are when the eye is pressed, and the
 * button can be reached and used from the keyboard.
 */
@Component({
  selector: "app-password-field",
  standalone: true,
  imports: [TPipe],
  templateUrl: "./password-field.html",
  styleUrl: "./password-field.css",
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => PasswordField),
      multi: true,
    },
  ],
})
export class PasswordField implements ControlValueAccessor {
  @Input() inputId = "";
  @Input() placeholder = "";
  @Input() ariaLabel = "";
  @Input() autocomplete = "";

  readonly visible = signal(false);

  @ViewChild("box") private box?: ElementRef<HTMLInputElement>;
  private pending: string | null = null;
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  ngAfterViewInit(): void {
    if (this.pending !== null && this.box) {
      this.box.nativeElement.value = this.pending;
      this.pending = null;
    }
  }

  writeValue(value: string | null): void {
    const text = value ?? "";
    if (this.box) {
      this.box.nativeElement.value = text;
    } else {
      this.pending = text;
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    if (this.box) {
      this.box.nativeElement.disabled = isDisabled;
    }
  }

  onInput(event: Event): void {
    this.onChange((event.target as HTMLInputElement).value);
  }

  onBlur(): void {
    this.onTouched();
  }

  toggle(): void {
    this.visible.update((on) => !on);
  }
}
