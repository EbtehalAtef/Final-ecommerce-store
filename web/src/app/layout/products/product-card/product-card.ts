import { environment } from "../../../../environments/environment";
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { IProduct } from "../../../core/models/product.model";
import { AuthService } from "../../../core/services/auth-service";
import { WishlistService } from "../../../core/services/wishlist-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-product-card",
  styleUrl: "./product-card.css",
  templateUrl: "./product-card.html",
})
export class ProductCard implements OnInit, OnDestroy {
  @Input() myProduct!: IProduct;
  @Output() addEvent: EventEmitter<IProduct> = new EventEmitter<IProduct>();
  staticURL = environment.filesURL;
  saved = false;
  brokenImage = "";
  wishError = "";
  auth = inject(AuthService);
  private _wishlist = inject(WishlistService);
  private _cdr = inject(ChangeDetectorRef);

  private _sub?: Subscription;

  ngOnInit(): void {
    this._sub = this._wishlist.getIds().subscribe((ids) => {
      this.saved = ids.includes(this.myProduct._id);
      this._cdr.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this._sub?.unsubscribe();
  }

  add() {
    this.addEvent.emit(this.myProduct);
  }

  heart() {
    this.wishError = "";
    this._wishlist.toggle(this.myProduct._id, (error) => {
      this.wishError = error;
      this._cdr.detectChanges();
    });
  }
}
