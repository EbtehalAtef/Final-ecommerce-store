import { Component, inject } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { AuthService } from "../../../core/services/auth-service";
import { TPipe } from "../../../core/i18n/t.pipe";

interface INavItem {
  label: string;
  link: string;
}

interface INavGroup {
  title: string;
  items: INavItem[];
}

@Component({
  imports: [TPipe, RouterOutlet, RouterLink, RouterLinkActive],
  selector: "app-admin-layout",
  templateUrl: "./admin-layout.html",
})
export class AdminLayout {
  auth = inject(AuthService);

  groups(): INavGroup[] {
    const all: { title: string; area: string; items: INavItem[] }[] = [
      {
        title: "Catalogue",
        area: "products",
        items: [
          { label: "Products", link: "/admin/products" },
          { label: "Categories", link: "/admin/categories" },
          { label: "Inventory", link: "/admin/inventory" },
        ],
      },
      {
        title: "Content",
        area: "content",
        items: [
          { label: "Home sections", link: "/admin/home-sections" },
          { label: "Pages", link: "/admin/pages" },
          { label: "FAQ", link: "/admin/faq" },
        ],
      },
      {
        title: "Orders",
        area: "orders",
        items: [
          { label: "Orders", link: "/admin/orders" },
          { label: "Returns", link: "/admin/returns" },
          { label: "Order feedback", link: "/admin/order-feedback" },
          { label: "Visits", link: "/admin/analytics" },
          { label: "Gift cards", link: "/admin/gift-cards" },
        ],
      },
      {
        title: "Customers",
        area: "customers",
        items: [
          { label: "Reviews", link: "/admin/reviews" },
          { label: "Messages", link: "/admin/messages" },
          { label: "Questions", link: "/admin/questions" },
        ],
      },
      {
        title: "Marketing",
        area: "marketing",
        items: [
          { label: "Brands", link: "/admin/brands" },
          { label: "Bundles", link: "/admin/bundles" },
          { label: "Offers", link: "/admin/offers" },
          { label: "Offers email", link: "/admin/newsletter" },
          { label: "Social", link: "/admin/social" },
        ],
      },
      {
        title: "Reports",
        area: "reports",
        items: [
          { label: "Reports", link: "/admin/reports" },
          { label: "Sales report", link: "/admin/report" },
          { label: "Audit log", link: "/admin/audit" },
        ],
      },
      {
        title: "Settings",
        area: "settings",
        items: [
          { label: "Season", link: "/admin/season" },
          { label: "Tax", link: "/admin/tax" },
          { label: "Store settings", link: "/admin/settings" },
        ],
      },
    ];
    const shown = all
      .map((group) => ({
        title: group.title,
        items: group.items.filter(() => this.auth.can(group.area)),
      }))
      .filter((group) => group.items.length > 0);
    if (this.auth.isOwner) {
      shown.push({
        title: "Team",
        items: [{ label: "Staff & permissions", link: "/admin/staff" }],
      });
    }
    return shown;
  }
}
