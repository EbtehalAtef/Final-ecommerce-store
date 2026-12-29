import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from "@angular/forms";
import { environment } from "../../../../environments/environment";
import { AdminService } from "../../../core/services/admin-service";
import { ContentService } from "../../../core/services/content-service";
import { IStore } from "../../../core/models/content.model";
import { AuthService } from "../../../core/services/auth-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule, FormsModule],
  selector: "app-admin-settings",
  templateUrl: "./admin-settings.html",
})
export class AdminSettings implements OnInit {
  store: IStore = {
    logo: "",
    storeName: "Store",
    contactEmail: "",
    contactPhone: "",
    contactAddress: "",
    heroTitle: "",
    heroText: "",
    heroImage: "",
    heroImageSummer: "",
    heroImageWinter: "",
  };
  message = "";
  loadError = "";
  saved = "";
  saving = false;
  loaded = false;
  logoFile: File | null = null;
  uploading = "";
  heroFile: File | null = null;
  heroSummerFile: File | null = null;
  heroWinterFile: File | null = null;
  windowDays: number | null = null;
  windowSaved = "";
  windowProblem = "";
  windowLoading = false;
  windowSaving = false;
  staticURL = environment.filesURL;
  storeForm = new FormGroup({
    storeName: new FormControl(""),
    contactEmail: new FormControl(""),
    contactPhone: new FormControl(""),
    contactAddress: new FormControl(""),
    heroTitle: new FormControl(""),
    heroText: new FormControl(""),
  });
  private _admin = inject(AdminService);
  private _content = inject(ContentService);
  mailTo = "";
  mailSending = false;
  mailMessage = "";
  mailDetail = "";
  mailSentTo = "";
  mailSentHost = "";
  mailOk = false;
  shippingZones: {
    governorate: string;
    governorateEn: string;
    fee: number;
    etaFrom: number;
    etaTo: number;
  }[] = [];
  shippingFallback = { fee: 0, etaFrom: 0, etaTo: 0 };
  shippingFreeOver = 0;
  shippingInternational = {
    isActive: false,
    countries: [] as {
      country: string;
      countryEn: string;
      fee: number;
      etaFrom: number;
      etaTo: number;
    }[],
  };
  shippingWeight = {
    isActive: false,
    includedKg: 0,
    perKg: 0,
    maxFee: 0,
  };
  minOrderAmount = 0;
  minOrderSaving = false;
  minOrderSaved = "";
  minOrderProblem = "";
  shippingLoading = false;
  shippingSaving = false;
  shippingProblem = "";
  shippingSaved = "";
  walletVodafone = "";
  walletInstapay = "";
  walletNote = "";
  walletSaving = false;
  walletSaved = "";
  walletProblem = "";
  sizeRows: {
    size: string;
    chest: string;
    waist: string;
    hip: string;
    length: string;
  }[] = [];
  sizeUnit = "cm";
  sizeNote = "";
  sizeSaving = false;
  sizeSaved = "";
  sizeProblem = "";
  cartHours: number | null = null;
  cartSaving = false;
  cartSaved = "";
  cartProblem = "";
  loyalty = {
    isActive: true,
    pointsPer100: 2,
    valuePerPoint: 0.25,
    minRedeem: 100,
  };
  loyaltySaving = false;
  loyaltySaved = "";
  loyaltyProblem = "";
  private _auth = inject(AuthService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.mailTo = this._auth.user?.email || "";
    this.load();
    this.loadWindow();
    this.loadShipping();
    this.loadWallet();
    this.loadSizeGuide();
    this.loadCartReminder();
    this.loadLoyalty();
    this.loadMinOrder();
    this.loadBackupSchedule();
  }

  loadLoyalty() {
    this._admin
      .getOne<{
        isActive: boolean;
        pointsPer100: number;
        valuePerPoint: number;
        minRedeem: number;
      }>("/setting/loyalty")
      .subscribe({
        next: (res) => {
          this.loyalty = res.data;
          this._cdr.detectChanges();
        },
        error: () => {
          this.loyaltyProblem = "could not load the points settings";
          this._cdr.detectChanges();
        },
      });
  }

  saveLoyalty() {
    if (this.loyaltySaving) {
      return;
    }
    this.loyaltySaved = "";
    this.loyaltyProblem = "";
    this.loyaltySaving = true;
    this._admin.update("/setting/loyalty", this.loyalty).subscribe({
      next: () => {
        this.loyaltySaving = false;
        this.loyaltySaved = "Points settings saved.";
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loyaltySaving = false;
        this.loyaltyProblem =
          err.error?.error || "could not save the points settings";
        this._cdr.detectChanges();
      },
    });
  }

  loadCartReminder() {
    this._admin.getOne<{ hours: number }>("/setting/cart-reminder").subscribe({
      next: (res) => {
        this.cartHours = res.data.hours;
        this._cdr.detectChanges();
      },
      error: () => {
        this.cartHours = null;
      },
    });
  }

  saveCartReminder() {
    if (this.cartSaving || this.cartHours === null) {
      return;
    }
    this.cartSaved = "";
    this.cartProblem = "";
    const typed = Number(this.cartHours);
    if (!Number.isInteger(typed) || typed < 1 || typed > 72) {
      this.cartProblem = "Write a whole number of hours from 1 to 72.";
      this._cdr.detectChanges();
      return;
    }
    this.cartSaving = true;
    this._admin
      .update<{ hours: number }>("/setting/cart-reminder", { hours: typed })
      .subscribe({
        next: (res) => {
          this.cartSaving = false;
          this.cartHours = res.data.hours;
          this.cartSaved = "Saved.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.cartSaving = false;
          this.cartProblem = err.error?.error || "could not save it";
          this._cdr.detectChanges();
        },
      });
  }

  loadSizeGuide() {
    this._admin
      .getOne<{
        unit: string;
        note: string;
        rows: {
          size: string;
          chest: string;
          waist: string;
          hip: string;
          length: string;
        }[];
      }>("/setting/size-guide")
      .subscribe({
        next: (res) => {
          this.sizeRows = res.data.rows;
          this.sizeUnit = res.data.unit;
          this.sizeNote = res.data.note || "";
          this._cdr.detectChanges();
        },
        error: () => {
          this.sizeProblem = "could not load the size guide";
          this._cdr.detectChanges();
        },
      });
  }

  addSizeRow() {
    this.sizeRows = [
      ...this.sizeRows,
      { size: "", chest: "", waist: "", hip: "", length: "" },
    ];
  }

  removeSizeRow(index: number) {
    this.sizeRows = this.sizeRows.filter((_, i) => i !== index);
  }

  saveSizeGuide() {
    if (this.sizeSaving) {
      return;
    }
    this.sizeSaved = "";
    this.sizeProblem = "";
    this.sizeSaving = true;
    this._admin
      .update("/setting/size-guide", {
        unit: this.sizeUnit,
        note: this.sizeNote,
        rows: this.sizeRows.filter((r) => String(r.size || "").trim()),
      })
      .subscribe({
        next: (res) => {
          this.sizeSaving = false;
          const data = res.data as {
            rows: {
              size: string;
              chest: string;
              waist: string;
              hip: string;
              length: string;
            }[];
          };
          this.sizeRows = data.rows;
          this.sizeSaved = "Size guide saved.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.sizeSaving = false;
          this.sizeProblem =
            err.error?.error || "could not save the size guide";
          this._cdr.detectChanges();
        },
      });
  }

  loadWallet() {
    this._admin
      .getOne<{ vodafone: string; instapay: string; note: string }>(
        "/setting/wallet",
      )
      .subscribe({
        next: (res) => {
          this.walletVodafone = res.data.vodafone || "";
          this.walletInstapay = res.data.instapay || "";
          this.walletNote = res.data.note || "";
          this._cdr.detectChanges();
        },
        error: () => {
          this.walletProblem = "could not load the wallet numbers";
          this._cdr.detectChanges();
        },
      });
  }

  saveWallet() {
    if (this.walletSaving) {
      return;
    }
    this.walletSaved = "";
    this.walletProblem = "";
    this.walletSaving = true;
    this._admin
      .update("/setting/wallet", {
        vodafone: this.walletVodafone,
        instapay: this.walletInstapay,
        note: this.walletNote,
      })
      .subscribe({
        next: () => {
          this.walletSaving = false;
          this.walletSaved = "Wallet numbers saved.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.walletSaving = false;
          this.walletProblem =
            err.error?.error || "could not save the wallet numbers";
          this._cdr.detectChanges();
        },
      });
  }

  loadShipping() {
    this.shippingLoading = true;
    this.shippingProblem = "";
    this._admin
      .getOne<{
        zones: {
          governorate: string;
          governorateEn: string;
          fee: number;
          etaFrom: number;
          etaTo: number;
        }[];
        fallback: { fee: number; etaFrom: number; etaTo: number };
        freeOver: number;
        international?: {
          isActive: boolean;
          countries: {
            country: string;
            countryEn: string;
            fee: number;
            etaFrom: number;
            etaTo: number;
          }[];
        };
        weight?: {
          isActive: boolean;
          includedKg: number;
          perKg: number;
          maxFee: number;
        };
      }>("/setting/shipping")
      .subscribe({
        next: (res) => {
          this.shippingZones = res.data.zones;
          this.shippingFallback = res.data.fallback;
          this.shippingFreeOver = res.data.freeOver;
          this.shippingInternational = {
            isActive: !!(
              res.data.international && res.data.international.isActive
            ),
            countries:
              (res.data.international && res.data.international.countries) ||
              [],
          };
          this.shippingWeight = res.data.weight || {
            isActive: false,
            includedKg: 0,
            perKg: 0,
            maxFee: 0,
          };
          this.shippingLoading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.shippingLoading = false;
          this.shippingProblem =
            err.error?.error || "could not load the shipping prices";
          this._cdr.detectChanges();
        },
      });
  }

  backupSchedule = {
    isActive: false,
    hour: 3,
    keep: 7,
    lastRunAt: "",
    lastResult: "",
    lastFile: "",
  };
  backupList: string[] = [];
  backupBusy = false;
  backupSaved = "";
  backupProblem = "";

  loadBackupSchedule() {
    this._admin
      .getOne<{
        isActive: boolean;
        hour: number;
        keep: number;
        lastRunAt: string;
        lastResult: string;
        lastFile: string;
      }>("/setting/backup-schedule")
      .subscribe({
        next: (res) => {
          this.backupSchedule = res.data;
          const list = (res as unknown as { backups?: string[] }).backups;
          this.backupList = list || [];
          this._cdr.detectChanges();
        },
        error: () => {
          this.backupList = [];
        },
      });
  }

  saveBackupSchedule() {
    if (this.backupBusy) {
      return;
    }
    this.backupBusy = true;
    this.backupSaved = "";
    this.backupProblem = "";
    this._admin
      .update<unknown>("/setting/backup-schedule", {
        isActive: this.backupSchedule.isActive,
        hour: Number(this.backupSchedule.hour) || 0,
        keep: Number(this.backupSchedule.keep) || 1,
      })
      .subscribe({
        next: () => {
          this.backupBusy = false;
          this.backupSaved = "The backup schedule is saved.";
          this.loadBackupSchedule();
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.backupBusy = false;
          this.backupProblem =
            err.error?.error || "could not save the backup schedule";
          this._cdr.detectChanges();
        },
      });
  }

  runBackupNow() {
    if (this.backupBusy) {
      return;
    }
    this.backupBusy = true;
    this.backupSaved = "";
    this.backupProblem = "";
    this._admin.add<unknown>("/setting/backup-now", {}).subscribe({
      next: () => {
        this.backupBusy = false;
        this.backupSaved = "The backup is ready.";
        this.loadBackupSchedule();
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.backupBusy = false;
        this.backupProblem = err.error?.error || "the backup did not finish";
        this._cdr.detectChanges();
      },
    });
  }

  loadMinOrder() {
    this._admin.getOne<{ amount: number }>("/setting/min-order").subscribe({
      next: (res) => {
        this.minOrderAmount = Number(res.data.amount) || 0;
        this._cdr.detectChanges();
      },
      error: () => {
        this.minOrderAmount = 0;
      },
    });
  }

  saveMinOrder() {
    if (this.minOrderSaving) {
      return;
    }
    this.minOrderSaved = "";
    this.minOrderProblem = "";
    this.minOrderSaving = true;
    this._admin
      .update<{ amount: number }>("/setting/min-order", {
        amount: Number(this.minOrderAmount) || 0,
      })
      .subscribe({
        next: (res) => {
          this.minOrderSaving = false;
          this.minOrderAmount = res.data.amount;
          this.minOrderSaved = "The smallest order is saved.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.minOrderSaving = false;
          this.minOrderProblem =
            err.error?.error || "could not save the smallest order";
          this._cdr.detectChanges();
        },
      });
  }

  addCountry() {
    this.shippingInternational.countries.push({
      country: "",
      countryEn: "",
      fee: 0,
      etaFrom: 7,
      etaTo: 12,
    });
  }

  removeCountry(at: number) {
    this.shippingInternational.countries.splice(at, 1);
  }

  saveShipping() {
    if (this.shippingSaving) {
      return;
    }
    this.shippingSaved = "";
    this.shippingProblem = "";
    this.shippingSaving = true;
    this._admin
      .update<unknown>("/setting/shipping", {
        zones: this.shippingZones,
        fallback: this.shippingFallback,
        freeOver: this.shippingFreeOver,
        weight: this.shippingWeight,
        international: this.shippingInternational,
      })
      .subscribe({
        next: () => {
          this.shippingSaving = false;
          this.shippingSaved = "Shipping prices saved.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.shippingSaving = false;
          this.shippingProblem =
            err.error?.error || "could not save the shipping prices";
          this._cdr.detectChanges();
        },
      });
  }

  loadWindow() {
    this.windowLoading = true;
    this._admin.getOne<{ days: number }>("/setting/return-window").subscribe({
      next: (res) => {
        this.windowDays = res.data.days;
        this.windowLoading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.windowDays = null;
        this.windowLoading = false;
        this.windowProblem =
          err.error?.error || "could not load the return window";
        this._cdr.detectChanges();
      },
    });
  }

  saveWindow() {
    if (this.windowSaving || this.windowDays === null) {
      return;
    }
    this.windowSaved = "";
    const typed = Number(this.windowDays);
    if (!Number.isInteger(typed) || typed < 0 || typed > 365) {
      this.windowProblem = "The days have to be a whole number from 0 to 365";
      this._cdr.detectChanges();
      return;
    }
    this.windowProblem = "";
    this.windowSaving = true;
    this._admin
      .update<{ days: number }>("/setting/return-window", { days: typed })
      .subscribe({
        next: (res) => {
          this.windowSaving = false;
          this.windowDays = res.data.days;
          this.windowSaved = "Return window saved.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.windowSaving = false;
          this.windowProblem =
            err.error?.error || "could not save the return window";
          this._cdr.detectChanges();
        },
      });
  }

  sendTestMail() {
    if (this.mailSending) {
      return;
    }
    this.mailMessage = "";
    this.mailDetail = "";
    this.mailSending = true;
    this._admin.add("/admin/mail-test", { to: this.mailTo }).subscribe({
      next: (res) => {
        this.mailSending = false;
        this.mailOk = true;
        const data = (res as { data?: { host?: string; to?: string } }).data;
        this.mailSentTo = (data && data.to) || this.mailTo;
        this.mailSentHost = (data && data.host) || "";
        this.mailMessage = "Test message sent to {to} from {host}.";
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.mailSending = false;
        this.mailOk = false;
        this.mailMessage = "Could not send the test message";
        this.mailDetail = err.error?.error || "";
        this._cdr.detectChanges();
      },
    });
  }

  load() {
    this.loadError = "";
    this._content.getStore().subscribe({
      next: (res) => {
        this.loaded = true;
        this.store = res.data;
        this.storeForm.patchValue({
          storeName: res.data.storeName,
          contactEmail: res.data.contactEmail,
          contactPhone: res.data.contactPhone,
          contactAddress: res.data.contactAddress,
          heroTitle: res.data.heroTitle,
          heroText: res.data.heroText,
        });
        this._content.refreshStore();
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loadError =
          err.error?.error || "could not load the store settings";
        this._cdr.detectChanges();
      },
    });
  }

  save() {
    if (!this.loaded || this.saving) {
      return;
    }
    this.message = "";
    this.saved = "";
    this.saving = true;
    this._admin.saveStore(this.storeForm.value).subscribe({
      next: () => {
        this.saving = false;
        this.saved = "Settings saved.";
        this.load();
      },
      error: (err) => {
        this.saving = false;
        this.message = err.error?.error || "could not save the settings";
        this._cdr.detectChanges();
      },
    });
  }

  pickLogo(event: Event) {
    const input = event.target as HTMLInputElement;
    this.logoFile =
      input.files && input.files.length > 0 ? input.files[0] : null;
  }

  pickHeroSummer(event: Event) {
    const input = event.target as HTMLInputElement;
    this.heroSummerFile =
      input.files && input.files.length > 0 ? input.files[0] : null;
  }

  pickHeroWinter(event: Event) {
    const input = event.target as HTMLInputElement;
    this.heroWinterFile =
      input.files && input.files.length > 0 ? input.files[0] : null;
  }

  uploadHeroSummer() {
    this.upload("/setting/hero-image-summer", this.heroSummerFile, () => {
      this.heroSummerFile = null;
    });
  }

  uploadHeroWinter() {
    this.upload("/setting/hero-image-winter", this.heroWinterFile, () => {
      this.heroWinterFile = null;
    });
  }

  pickHero(event: Event) {
    const input = event.target as HTMLInputElement;
    this.heroFile =
      input.files && input.files.length > 0 ? input.files[0] : null;
  }

  uploadLogo() {
    this.upload("/setting/logo", this.logoFile, () => {
      this.logoFile = null;
    });
  }

  uploadHero() {
    this.upload("/setting/hero-image", this.heroFile, () => {
      this.heroFile = null;
    });
  }

  private upload(path: string, file: File | null, done: () => void) {
    if (this.uploading) {
      return;
    }
    this.message = "";
    this.saved = "";
    if (!file) {
      this.message = "choose an image file first";
      return;
    }
    this.uploading = path;
    this._admin.uploadImage(path, file).subscribe({
      next: () => {
        this.uploading = "";
        this.saved = "Image saved.";
        done();
        this.load();
      },
      error: (err) => {
        this.uploading = "";
        this.message = err.error?.error || "could not save the image";
        this._cdr.detectChanges();
      },
    });
  }
}
