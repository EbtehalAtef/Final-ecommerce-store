import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { phoneValidator } from "../../../core/validators/phone";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { AuthService } from "../../../core/services/auth-service";
import { ShopService } from "../../../core/services/shop-service";
import { IAddress, addressText } from "../../../core/models/user.model";
import { TPipe } from "../../../core/i18n/t.pipe";
import { I18nService } from "../../../core/i18n/i18n.service";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink],
  selector: "app-addresses",
  templateUrl: "./addresses.html",
})
export class Addresses implements OnInit {
  addressesList: IAddress[] = [];
  error = "";
  loadFailed = false;
  editId = "";
  confirmId = "";
  auth = inject(AuthService);
  saved = false;
  addressForm = new FormGroup({
    label: new FormControl("", [Validators.required, Validators.maxLength(40)]),
    country: new FormControl("Egypt", [
      Validators.required,
      Validators.maxLength(60),
    ]),
    governorate: new FormControl("", [
      Validators.required,
      Validators.maxLength(60),
    ]),
    area: new FormControl("", [Validators.required, Validators.maxLength(80)]),
    street: new FormControl("", [
      Validators.required,
      Validators.maxLength(160),
    ]),
    floor: new FormControl("", [Validators.maxLength(40)]),
    phone: new FormControl("", [phoneValidator]),
  });
  text = addressText;
  countries: string[] = [];
  governorates: {
    governorate: string;
    governorateEn: string;
    fee: number;
    etaFrom: number;
    etaTo: number;
  }[] = [];
  i18n = inject(I18nService);
  private _shop = inject(ShopService);
  private _cdr = inject(ChangeDetectorRef);
  private _route = inject(ActivatedRoute);
  private _router = inject(Router);

  ngOnInit(): void {
    this.load();
    this._shop.shippingSettings().subscribe({
      next: (res) => {
        this.governorates = res.data.zones;
        const intl = res.data.international;
        this.countries =
          intl && intl.isActive
            ? intl.countries.map((c) => c.country).filter(Boolean)
            : [];
        this._cdr.detectChanges();
      },
      error: () => {
        this.governorates = [];
        this._cdr.detectChanges();
      },
    });
  }

  knownGovernorate() {
    const value = String(
      this.addressForm.controls.governorate.value || "",
    ).trim();
    if (!value) {
      return true;
    }
    return this.governorates.some((g) => g.governorate === value);
  }

  load() {
    if (!this.auth.isLoggedIn) {
      return;
    }
    this._shop.getAddresses().subscribe({
      next: (res) => {
        this.addressesList = res.data;
        this.loadFailed = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.addressesList = [];
        this.loadFailed = true;
        this.error =
          err.error?.error ||
          "could not load your addresses now. Try again in a moment.";
        this._cdr.detectChanges();
      },
    });
  }

  save() {
    this.error = "";
    this.loadFailed = false;
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      this.error =
        "Fill the label, the country, the governorate, the area and the street, and check the phone number.";
      this._cdr.detectChanges();
      return;
    }
    const request = this.editId
      ? this._shop.updateAddress(this.editId, this.addressForm.value)
      : this._shop.addAddress(this.addressForm.value);
    request.subscribe({
      next: () => {
        this.resetForm();
        this.load();
        // the customer came here from the checkout: take them back to it
        const back = this._route.snapshot.queryParamMap.get("returnUrl");
        if (back) {
          this._router.navigateByUrl(back, {
            state: { addressSaved: true },
          });
        } else {
          this.saved = true;
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.error || "could not save";
        this._cdr.detectChanges();
      },
    });
  }

  resetForm() {
    this.editId = "";
    this.addressForm.reset({
      label: "",
      country: "Egypt",
      governorate: "",
      area: "",
      street: "",
      floor: "",
      phone: "",
    });
  }

  edit(a: IAddress) {
    this.error = "";
    this.loadFailed = false;
    this.confirmId = "";
    this.editId = a._id;
    this.addressForm.patchValue({
      label: a.label,
      country: a.country,
      governorate: a.governorate,
      area: a.area,
      street: a.street,
      floor: a.floor || "",
      phone: a.phone || "",
    });
  }

  cancelEdit() {
    this.error = "";
    this.resetForm();
  }

  makeDefault(a: IAddress) {
    this.error = "";
    this.loadFailed = false;
    this._shop.updateAddress(a._id, { isDefault: true }).subscribe({
      next: () => {
        this.load();
      },
      error: (err) => {
        this.error =
          err.error?.error || "could not make this address the default one";
        this._cdr.detectChanges();
      },
    });
  }

  askDelete(a: IAddress) {
    this.confirmId = a._id;
  }

  cancelDelete() {
    this.confirmId = "";
  }

  remove(a: IAddress) {
    this.confirmId = "";
    this.error = "";
    this.loadFailed = false;
    this._shop.deleteAddress(a._id).subscribe({
      next: () => {
        if (this.editId === a._id) {
          this.resetForm();
        }
        this.load();
      },
      error: (err) => {
        this.error = err.error?.error || "could not delete this address";
        this._cdr.detectChanges();
      },
    });
  }
}
