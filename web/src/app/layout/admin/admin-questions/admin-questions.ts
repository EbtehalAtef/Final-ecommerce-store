import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { Pager } from "../../../shared/pager/pager";
import { cairoDate } from "../../../core/date";

interface IQuestion {
  _id: string;
  productName: string;
  name: string;
  question: string;
  answer: string;
  answeredAt?: string | null;
  createdAt: string;
}

@Component({
  imports: [TPipe, FormsModule, Pager],
  selector: "app-admin-questions",
  templateUrl: "./admin-questions.html",
})
export class AdminQuestions implements OnInit {
  questions: IQuestion[] = [];
  drafts: Record<string, string> = {};
  busyId = "";
  message = "";
  okMessage = "";
  page = 1;
  pages = 1;
  onlyUnanswered = false;
  loading = true;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    const query =
      "/question/all?page=" +
      this.page +
      (this.onlyUnanswered ? "&only=unanswered" : "");
    this._admin.getList<IQuestion>(query).subscribe({
      next: (res) => {
        this.questions = res.data;
        this.pages = res.pages ?? 1;
        this.message = "";
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the questions";
        this.loading = false;
        this._cdr.detectChanges();
      },
    });
  }

  draftOf(row: IQuestion) {
    return this.drafts[row._id] !== undefined
      ? this.drafts[row._id]
      : row.answer || "";
  }

  setDraft(row: IQuestion, event: Event) {
    this.drafts[row._id] = (event.target as HTMLTextAreaElement).value;
  }

  send(row: IQuestion) {
    if (this.busyId) {
      return;
    }
    const answer = String(this.draftOf(row) || "").trim();
    if (answer.length < 2) {
      this.message = "Write the answer first.";
      this._cdr.detectChanges();
      return;
    }
    this.busyId = row._id;
    this.message = "";
    this.okMessage = "";
    this._admin
      .update("/question/" + row._id + "/answer", { answer })
      .subscribe({
        next: () => {
          this.busyId = "";
          this.okMessage = "Answer saved and the customer was told.";
          delete this.drafts[row._id];
          this.load();
        },
        error: (err) => {
          this.busyId = "";
          this.message = err.error?.error || "could not save the answer";
          this._cdr.detectChanges();
        },
      });
  }

  hide(row: IQuestion) {
    if (!confirm("Hide this question from the product page?")) {
      return;
    }
    this._admin.update("/question/" + row._id + "/hide", {}).subscribe({
      next: () => this.load(),
      error: (err) => {
        this.message = err.error?.error || "could not hide it";
        this._cdr.detectChanges();
      },
    });
  }

  remove(row: IQuestion) {
    if (!confirm("Delete this question for good?")) {
      return;
    }
    this._admin.remove("/question/" + row._id).subscribe({
      next: () => this.load(),
      error: (err) => {
        this.message = err.error?.error || "could not delete it";
        this._cdr.detectChanges();
      },
    });
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }

  toggleOnly() {
    this.onlyUnanswered = !this.onlyUnanswered;
    this.page = 1;
    this.load();
  }

  date(value?: string | null) {
    return value ? cairoDate(value) : "";
  }
}
