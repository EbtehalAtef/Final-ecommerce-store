import { DOCUMENT, inject, Service } from "@angular/core";
import { NavigationEnd, NavigationStart, Router } from "@angular/router";
import { filter } from "rxjs";

export interface IPageSeo {
  title: string;
  description?: string;
  image?: string;
  type?: string;
  jsonLd?: { id: string; data: unknown | null }[];
}

@Service()
export class SeoService {
  private _router = inject(Router);
  private _document = inject(DOCUMENT);

  constructor() {
    this.setCanonical(this._router.url);
    this.setSiteJsonLd();
    this._router.events
      .pipe(filter((e) => e instanceof NavigationStart))
      .subscribe((e) => {
        const event = e as NavigationStart;
        this.resetPage(event.url);
      });
    this._router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => {
        this.setCanonical(this._router.url);
      });
  }

  setPage(page: IPageSeo) {
    const title = page.title;
    this._document.title = title;
    const description = page.description || "";
    this.setMeta("name", "description", description);
    this.setMeta("property", "og:title", title);
    this.setMeta("property", "og:description", description);
    this.setMeta("property", "og:type", page.type || "website");
    this.setMeta(
      "property",
      "og:url",
      this._document.location.origin + this._router.url.split("?")[0],
    );
    this.setMeta(
      "name",
      "twitter:card",
      page.image ? "summary_large_image" : "summary",
    );
    this.setMeta("name", "twitter:title", title);
    this.setMeta("name", "twitter:description", description);
    if (page.image) {
      this.setMeta("property", "og:image", page.image);
      this.setMeta("name", "twitter:image", page.image);
    } else {
      this.removeMeta("property", "og:image");
      this.removeMeta("name", "twitter:image");
    }
    for (const row of page.jsonLd || []) {
      this.setJsonLd(row.id, row.data);
    }
  }

  private resetPage(url: string) {
    this._document.title = "Store";
    this.setMeta("name", "description", "");
    this.setMeta("property", "og:title", "Store");
    this.setMeta("property", "og:description", "");
    this.setMeta("property", "og:type", "website");
    this.setMeta(
      "property",
      "og:url",
      this._document.location.origin + url.split("?")[0].split("#")[0],
    );
    this.setMeta("name", "twitter:card", "summary");
    this.setMeta("name", "twitter:title", "Store");
    this.setMeta("name", "twitter:description", "");
    this.removeMeta("property", "og:image");
    this.removeMeta("name", "twitter:image");
    this.clearPageJsonLd();
  }

  private removeMeta(attribute: "name" | "property", key: string) {
    const tag = this._document.querySelector(`meta[${attribute}="${key}"]`);
    if (tag) {
      tag.remove();
    }
  }

  private clearPageJsonLd() {
    const rows = Array.from(
      this._document.head.querySelectorAll(
        'script[type="application/ld+json"]',
      ),
    );
    for (const row of rows) {
      if (row.id !== "site-json-ld") {
        row.remove();
      }
    }
  }

  private setMeta(attribute: "name" | "property", key: string, value: string) {
    let tag = this._document.querySelector(
      `meta[${attribute}="${key}"]`,
    ) as HTMLMetaElement | null;
    if (!tag) {
      tag = this._document.createElement("meta");
      tag.setAttribute(attribute, key);
      this._document.head.appendChild(tag);
    }
    tag.setAttribute("content", value);
  }

  setJsonLd(id: string, data: unknown | null) {
    const old = this._document.getElementById(id);
    if (old) {
      old.remove();
    }
    if (!data) {
      return;
    }
    const script = this._document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.textContent = JSON.stringify(data);
    this._document.head.appendChild(script);
  }

  private setSiteJsonLd() {
    const origin = this._document.location.origin;
    this.setJsonLd("site-json-ld", {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          name: "Store",
          url: origin,
          potentialAction: {
            "@type": "SearchAction",
            target: origin + "/products?search={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        },
        { "@type": "Organization", name: "Store", url: origin },
      ],
    });
  }

  setBreadcrumb(rows: { name: string; path: string }[]) {
    if (rows.length === 0) {
      return;
    }
    this.setJsonLd("breadcrumb-json-ld", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: rows.map((row, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: row.name,
        item: this._document.location.origin + row.path,
      })),
    });
  }

  private setCanonical(url: string) {
    const clean = url.split("?")[0].split("#")[0];
    let link = this._document.querySelector(
      "link[rel='canonical']",
    ) as HTMLLinkElement | null;
    if (!link) {
      link = this._document.createElement("link");
      link.setAttribute("rel", "canonical");
      this._document.head.appendChild(link);
    }
    link.setAttribute("href", this._document.location.origin + clean);
  }
}
