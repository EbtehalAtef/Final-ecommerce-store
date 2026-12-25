import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { IFaq } from "../../core/models/content.model";
import { ContentService } from "../../core/services/content-service";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ],
  selector: "app-faq",
  styleUrl: "./faq.css",
  templateUrl: "./faq.html",
})
export class Faq implements OnInit {
  faqList: IFaq[] = [];
  loaded = false;
  loadError = "";
  private _route = inject(ActivatedRoute);
  private _contentService = inject(ContentService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    const answer = this._route.snapshot.data["faqs"];
    if (answer && answer.ok) {
      this.faqList = answer.data || [];
      this.loaded = true;
    } else {
      this.loadError = "could not load the questions";
    }
    this._cdr.detectChanges();
  }

  retry() {
    this.loadError = "";
    this._contentService.getFaqs().subscribe({
      next: (res) => {
        this.faqList = res.data || [];
        this.loaded = true;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loadError = err.error?.error || "could not load the questions";
        this._cdr.detectChanges();
      },
    });
  }
}
