import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import { AuthService } from "./auth-service";
import { IProduct } from "../models/product.model";
import { customerOnly } from "../customer-only";

@Service()
export class WishlistService {
  private apiURL = environment.apiURL;
  private _http = inject(HttpClient);
  private _auth = inject(AuthService);
  private idsList: BehaviorSubject<string[]> = new BehaviorSubject<string[]>(
    [],
  );
  private idsRetry: ReturnType<typeof setTimeout> | null = null;
  private idsTries = 0;

  constructor() {
    this._auth.getUser().subscribe((u) => {
      if (u) {
        this.loadIds();
      } else {
        this.idsList.next([]);
      }
    });
  }

  getIds() {
    return this.idsList.asObservable();
  }

  isSaved(productId: string) {
    return this.idsList.value.includes(productId);
  }

  loadIds() {
    if (this.idsRetry) {
      clearTimeout(this.idsRetry);
      this.idsRetry = null;
    }
    this._http
      .get<{ message: string; data: string[] }>(this.apiURL + "/wishlist/ids", {
        context: customerOnly(),
      })
      .subscribe({
        next: (res) => {
          this.idsTries = 0;
          this.idsList.next(res.data);
        },
        error: () => {
          if (this.idsTries >= 5) {
            return;
          }
          this.idsTries = this.idsTries + 1;
          this.idsRetry = setTimeout(() => {
            this.idsRetry = null;
            this.loadIds();
          }, 4000);
        },
      });
  }

  getList(page: number) {
    return this._http.get<{
      message: string;
      data: IProduct[];
      page: number;
      pages: number;
      total: number;
    }>(this.apiURL + "/wishlist?page=" + page, { context: customerOnly() });
  }

  toggle(productId: string, done: (error: string) => void) {
    if (this._auth.isAdmin) {
      done("The wishlist is for customers only.");
      return;
    }
    const saved = this.idsList.value.includes(productId);
    const request = saved
      ? this._http.delete(this.apiURL + "/wishlist/" + productId, {
          context: customerOnly(),
        })
      : this._http.post(
          this.apiURL + "/wishlist/" + productId,
          {},
          { context: customerOnly() },
        );
    request.subscribe({
      next: () => {
        this.idsList.next(
          saved
            ? this.idsList.value.filter((id) => id !== productId)
            : [...this.idsList.value, productId],
        );
        done("");
      },
      error: (err) => {
        done(err.error?.error || "could not update the wishlist");
      },
    });
  }
}
