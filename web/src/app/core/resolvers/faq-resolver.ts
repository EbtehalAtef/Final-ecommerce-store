import { inject, Service } from "@angular/core";
import {
  ActivatedRouteSnapshot,
  MaybeAsync,
  RedirectCommand,
  Resolve,
  RouterStateSnapshot,
} from "@angular/router";
import { catchError, map, of } from "rxjs";
import { ContentService } from "../services/content-service";
import { IFaq } from "../models/content.model";

@Service()
export class FaqResolver implements Resolve<{ ok: boolean; data?: IFaq[] }> {
  private _contentService = inject(ContentService);
  resolve(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot,
  ): MaybeAsync<{ ok: boolean; data?: IFaq[] } | RedirectCommand> {
    return this._contentService.getFaqs().pipe(
      map((res) => ({ ok: true, data: res.data || [] })),
      catchError(() => of({ ok: false })),
    );
  }
}
