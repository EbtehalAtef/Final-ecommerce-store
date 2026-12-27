import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { IOrder } from "../../../core/models/user.model";
import { AuthService } from "../../../core/services/auth-service";
import { ShopService } from "../../../core/services/shop-service";
import { ContentService } from "../../../core/services/content-service";
import { IStore } from "../../../core/models/content.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink],
  selector: "app-contact",
  templateUrl: "./contact.html",
})
export class Contact implements OnInit {
  ordersList: IOrder[] = [];
  message = "";
  error = "";
  sending = false;
  auth = inject(AuthService);
  store: IStore = {
    logo: "",
    storeName: "Store",
    contactEmail: "",
    contactPhone: "",
    contactAddress: "",
    heroTitle: "",
    heroText: "",
    heroImage: "",
  };
  contactForm = new FormGroup({
    orderId: new FormControl(""),
    message: new FormControl("", [
      Validators.required,
      Validators.maxLength(2000),
    ]),
  });
  private _route = inject(ActivatedRoute);
  private _shop = inject(ShopService);
  private _cdr = inject(ChangeDetectorRef);
  private _content = inject(ContentService);

  ngOnInit(): void {
    this._content.getStoreData().subscribe((store) => {
      this.store = store;
      this._cdr.detectChanges();
    });
    this._content.refreshStore();
    if (!this.auth.isLoggedIn) {
      return;
    }
    this._shop.getMyOrdersForChoice().subscribe({
      next: (res) => {
        this.ordersList = res.data;
        const wanted = this._route.snapshot.queryParamMap.get("orderId");
        if (wanted && this.ordersList.some((o) => o._id === wanted)) {
          this.contactForm.patchValue({ orderId: wanted });
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.ordersList = [];
        if (err.status !== 403) {
          this.error =
            "Your orders could not be loaded now, so the message can not be linked to an order.";
        }
        this._cdr.detectChanges();
      },
    });
  }

  send() {
    if (this.sending) {
      return;
    }
    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      this.error = "Write your message first.";
      this._cdr.detectChanges();
      return;
    }
    this.message = "";
    this.error = "";
    this.sending = true;
    this._shop
      .sendMessage(
        this.contactForm.value.message || "",
        this.contactForm.value.orderId || "",
      )
      .subscribe({
        next: () => {
          this.sending = false;
          this.message = "Message sent. Thank you.";
          this.contactForm.reset({ orderId: "", message: "" });
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.sending = false;
          this.error = err.error?.error || "could not send";
          this._cdr.detectChanges();
        },
      });
  }
}
