import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";
import { cairoDate } from "../../../core/date";

interface IStaff {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
  createdAt: string;
}

const AREAS = [
  "orders",
  "products",
  "customers",
  "marketing",
  "content",
  "settings",
  "reports",
];

@Component({
  imports: [TPipe, FormsModule],
  selector: "app-admin-staff",
  templateUrl: "./admin-staff.html",
})
export class AdminStaff implements OnInit {
  staff: IStaff[] = [];
  areas = AREAS;
  loading = true;
  busy = false;
  message = "";
  okMessage = "";
  showForm = false;
  editing = "";
  name = "";
  email = "";
  password = "";
  role = "manager";
  picked: { [key: string]: boolean } = {};
  private _http = inject(HttpClient);
  private _cdr = inject(ChangeDetectorRef);
  private apiURL = environment.apiURL;

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._http.get<{ data: IStaff[] }>(this.apiURL + "/admin/staff").subscribe({
      next: (res) => {
        this.staff = res.data;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the team";
        this.loading = false;
        this._cdr.detectChanges();
      },
    });
  }

  startAdd() {
    this.showForm = true;
    this.editing = "";
    this.name = "";
    this.email = "";
    this.password = "";
    this.role = "manager";
    this.picked = {};
    this.message = "";
    this.okMessage = "";
    this._cdr.detectChanges();
  }

  startEdit(member: IStaff) {
    this.showForm = true;
    this.editing = member.id;
    this.name = member.name;
    this.email = member.email;
    this.password = "";
    this.role = member.role;
    this.picked = {};
    for (const area of member.permissions || []) {
      this.picked[area] = true;
    }
    this.message = "";
    this.okMessage = "";
    this._cdr.detectChanges();
  }

  cancel() {
    this.showForm = false;
    this.message = "";
    this._cdr.detectChanges();
  }

  chosen() {
    return this.areas.filter((area) => this.picked[area]);
  }

  save() {
    if (this.busy) {
      return;
    }
    if (!this.name.trim()) {
      this.message = "Write the name first.";
      this._cdr.detectChanges();
      return;
    }
    if (!this.editing && !this.email.trim()) {
      this.message = "Write the email first.";
      this._cdr.detectChanges();
      return;
    }
    this.busy = true;
    this.message = "";
    this.okMessage = "";
    if (this.editing) {
      this._http
        .put<{ data: IStaff }>(this.apiURL + "/admin/staff/" + this.editing, {
          name: this.name,
          role: this.role,
          permissions: this.chosen(),
        })
        .subscribe({
          next: () => {
            this.busy = false;
            this.showForm = false;
            this.okMessage = "Saved.";
            this.load();
          },
          error: (err) => {
            this.busy = false;
            this.message = err.error?.error || "could not save";
            this._cdr.detectChanges();
          },
        });
      return;
    }
    this._http
      .post<{ data: IStaff }>(this.apiURL + "/admin/staff", {
        name: this.name,
        email: this.email,
        password: this.password,
        role: this.role,
        permissions: this.chosen(),
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.showForm = false;
          this.okMessage = "The account is ready, they can log in now.";
          this.load();
        },
        error: (err) => {
          this.busy = false;
          this.message = err.error?.error || "could not add the account";
          this._cdr.detectChanges();
        },
      });
  }

  remove(member: IStaff) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Remove " + member.name + " from the team?")
    ) {
      return;
    }
    this._http
      .delete<{ data: unknown }>(this.apiURL + "/admin/staff/" + member.id)
      .subscribe({
        next: () => {
          this.okMessage = "Removed.";
          this.load();
        },
        error: (err) => {
          this.message = err.error?.error || "could not remove";
          this._cdr.detectChanges();
        },
      });
  }

  areaLabel(area: string) {
    return (
      {
        orders: "Orders, returns and gift cards",
        products: "Products, categories and stock",
        customers: "Customers, reviews, messages and questions",
        marketing: "Offers, brands, bundles and social",
        content: "Home sections, pages and FAQ",
        settings: "Store settings, season and tax",
        reports: "Reports and the audit log",
      } as { [key: string]: string }
    )[area];
  }

  date(value: string) {
    return value ? cairoDate(value) : "";
  }
}
