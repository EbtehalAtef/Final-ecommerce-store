import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { Subscription, catchError, map, of, switchMap } from "rxjs";
import { SeoService } from "../../core/seo-service";
import { ContentService } from "../../core/services/content-service";
import { IPage } from "../../core/models/content.model";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ],
  selector: "app-page",
  styleUrl: "./page.css",
  templateUrl: "./page.html",
})
export class Page implements OnInit, OnDestroy {
  myPage!: IPage;
  notFound = false;
  private _route = inject(ActivatedRoute);
  private _contentService = inject(ContentService);
  private _cdr = inject(ChangeDetectorRef);
  private _seo = inject(SeoService);
  private subscriptions = new Subscription();

  ngOnInit(): void {
    this.subscriptions.add(
      this._route.params
        .pipe(
          switchMap((params) => {
            const slug = String(params["slug"] || "");
            this.notFound = false;
            return this._contentService.getPage(slug).pipe(
              map((res) => ({ found: true, page: res.data as IPage })),
              catchError(() =>
                of({ found: false, page: null as IPage | null }),
              ),
            );
          }),
        )
        .subscribe((result) => {
          if (!result.found || !result.page) {
            this.notFound = true;
            this._cdr.detectChanges();
            return;
          }
          this.myPage = result.page;
          const words = (this.myPage.content || "")
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          this._seo.setPage({
            title: `${this.myPage.title} - Store`,
            description: words.slice(0, 160),
          });
          this._seo.setBreadcrumb([
            { name: "Home", path: "/home" },
            { name: this.myPage.title, path: "/page/" + this.myPage.slug },
          ]);
          this._cdr.detectChanges();
        }),
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
