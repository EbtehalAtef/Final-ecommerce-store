import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import { AuthService } from "./auth-service";
import { INotification } from "../models/content.model";

@Service()
export class NotificationService {
  private apiURL = environment.apiURL;
  private _http = inject(HttpClient);
  private _auth = inject(AuthService);
  private unreadCount: BehaviorSubject<number> = new BehaviorSubject<number>(0);

  getUnread() {
    return this.unreadCount.asObservable();
  }

  refresh() {
    if (!this._auth.isLoggedIn) {
      this.unreadCount.next(0);
      return;
    }
    this._http
      .get<{ message: string; data: { unread: number } }>(
        this.apiURL + "/notification/unread-count",
      )
      .subscribe({
        next: (res) => {
          this.unreadCount.next(res.data.unread);
        },
        error: () => {
          this.unreadCount.next(0);
        },
      });
  }

  getList(page: number) {
    return this._http.get<{
      message: string;
      data: INotification[];
      page: number;
      pages: number;
      total: number;
      unread: number;
    }>(this.apiURL + "/notification?page=" + page);
  }

  markRead(id: string) {
    return this._http.put(this.apiURL + "/notification/" + id + "/read", {});
  }

  markAllRead() {
    return this._http.put(this.apiURL + "/notification/read-all", {});
  }
}
