import { Routes } from "@angular/router";
import { FaqResolver } from "./core/resolvers/faq-resolver";
import { authGuard } from "./core/guards/auth-guard";
import {
  adminGuard,
  ownerGuard,
  permissionGuard,
} from "./core/guards/admin-guard";
import { guestGuard } from "./core/guards/guest-guard";
import { unsavedChangesGuard } from "./core/guards/unsaved-changes-guard";

export const routes: Routes = [
  {
    path: "",
    loadComponent: () => import("./layout/layout").then((m) => m.Layout),
    children: [
      { path: "", redirectTo: "home", pathMatch: "full" },
      {
        path: "home",
        loadComponent: () => import("./layout/home/home").then((m) => m.Home),
        title: "Home - Store",
      },
      {
        path: "products",
        loadComponent: () =>
          import("./layout/products/products").then((m) => m.Products),
        title: "Products - Store",
      },
      {
        path: "product/:slug",
        loadComponent: () =>
          import("./layout/product-details/product-details").then(
            (m) => m.ProductDetails,
          ),
        title: "Product - Store",
      },
      {
        path: "compare",
        loadComponent: () =>
          import("./layout/compare/compare").then((m) => m.Compare),
        title: "Compare products - Store",
      },
      {
        path: "stylist",
        loadComponent: () =>
          import("./layout/stylist/stylist").then((m) => m.Stylist),
        title: "Style assistant - Store",
      },
      {
        path: "cart",
        loadComponent: () => import("./layout/cart/cart").then((m) => m.Cart),
        title: "Cart - Store",
      },
      {
        path: "faq",
        loadComponent: () => import("./layout/faq/faq").then((m) => m.Faq),
        resolve: { faqs: FaqResolver },
        title: "FAQ - Store",
      },
      {
        path: "page/:slug",
        loadComponent: () => import("./layout/page/page").then((m) => m.Page),
        title: "Page - Store",
      },
      {
        path: "unsubscribe",
        loadComponent: () =>
          import("./layout/shop/unsubscribe/unsubscribe").then(
            (m) => m.Unsubscribe,
          ),
        title: "Stock alerts - Store",
      },
      {
        path: "offers-off/:token",
        loadComponent: () =>
          import("./layout/shop/offers-off/offers-off").then(
            (m) => m.OffersOff,
          ),
        title: "Offers email - Store",
      },
      {
        path: "verify-email",
        loadComponent: () =>
          import("./layout/auth/verify-email/verify-email").then(
            (m) => m.VerifyEmail,
          ),
        title: "Confirm your email - Store",
      },
      {
        path: "track",
        loadComponent: () =>
          import("./layout/shop/track/track").then((m) => m.Track),
        title: "Track my order - Store",
      },
      {
        path: "login",
        loadComponent: () =>
          import("./layout/auth/login/login").then((m) => m.Login),
        canActivate: [guestGuard],
        title: "Login - Store",
      },
      {
        path: "signup",
        loadComponent: () =>
          import("./layout/auth/signup/signup").then((m) => m.Signup),
        canActivate: [guestGuard],
        title: "Sign up - Store",
      },
      {
        path: "forgot-password",
        loadComponent: () =>
          import("./layout/auth/forgot-password/forgot-password").then(
            (m) => m.ForgotPassword,
          ),
        title: "Forgot password - Store",
      },
      {
        path: "reset-password",
        loadComponent: () =>
          import("./layout/auth/reset-password/reset-password").then(
            (m) => m.ResetPassword,
          ),
        title: "Reset password - Store",
      },
      {
        path: "addresses",
        loadComponent: () =>
          import("./layout/shop/addresses/addresses").then((m) => m.Addresses),
        canActivate: [authGuard],
        title: "My addresses - Store",
      },
      {
        path: "orders",
        loadComponent: () =>
          import("./layout/shop/orders/orders").then((m) => m.Orders),
        canActivate: [authGuard],
        title: "My orders - Store",
      },
      {
        path: "orders/:id",
        loadComponent: () =>
          import("./layout/shop/order-detail/order-detail").then(
            (m) => m.OrderDetail,
          ),
        canActivate: [authGuard],
        title: "Order - Store",
      },
      {
        path: "orders/:id/invoice",
        loadComponent: () =>
          import("./layout/shop/invoice/invoice").then((m) => m.Invoice),
        canActivate: [authGuard],
        title: "Invoice - Store",
      },
      {
        path: "wishlist",
        loadComponent: () =>
          import("./layout/shop/wishlist/wishlist").then((m) => m.Wishlist),
        canActivate: [authGuard],
        title: "Wishlist - Store",
      },
      {
        path: "notifications",
        loadComponent: () =>
          import("./layout/shop/notifications/notifications").then(
            (m) => m.Notifications,
          ),
        canActivate: [authGuard],
        title: "Notifications - Store",
      },
      {
        path: "profile",
        loadComponent: () =>
          import("./layout/shop/profile/profile").then((m) => m.Profile),
        canActivate: [authGuard],
        title: "My profile - Store",
      },
      {
        path: "contact",
        loadComponent: () =>
          import("./layout/shop/contact/contact").then((m) => m.Contact),
        title: "Contact - Store",
      },
      {
        path: "admin",
        loadComponent: () =>
          import("./layout/admin/admin-layout/admin-layout").then(
            (m) => m.AdminLayout,
          ),
        canActivate: [adminGuard],
        title: "Admin - Store",
        children: [
          { path: "", redirectTo: "dashboard", pathMatch: "full" },
          {
            path: "dashboard",
            loadComponent: () =>
              import("./layout/admin/admin-dashboard/admin-dashboard").then(
                (m) => m.AdminDashboard,
              ),
            title: "Dashboard - Admin",
          },
          {
            path: "products",
            canActivate: [permissionGuard("products")],
            loadComponent: () =>
              import("./layout/admin/admin-products-list/admin-products-list").then(
                (m) => m.AdminProductsList,
              ),
            title: "Products - Admin",
          },
          {
            path: "products/add",
            canActivate: [permissionGuard("products")],
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-products-add/admin-products-add").then(
                (m) => m.AdminProductsAdd,
              ),
            title: "Add product - Admin",
          },
          {
            path: "products/edit/:id",
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-products-edit/admin-products-edit").then(
                (m) => m.AdminProductsEdit,
              ),
            title: "Edit product - Admin",
          },
          {
            path: "products/delete/:id",
            loadComponent: () =>
              import("./layout/admin/admin-products-delete/admin-products-delete").then(
                (m) => m.AdminProductsDelete,
              ),
            title: "Delete product - Admin",
          },
          {
            path: "categories",
            canActivate: [permissionGuard("products")],
            loadComponent: () =>
              import("./layout/admin/admin-categories-list/admin-categories-list").then(
                (m) => m.AdminCategoriesList,
              ),
            title: "Categories - Admin",
          },
          {
            path: "categories/add",
            canActivate: [permissionGuard("products")],
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-categories-add/admin-categories-add").then(
                (m) => m.AdminCategoriesAdd,
              ),
            title: "Add category - Admin",
          },
          {
            path: "categories/edit/:id",
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-categories-edit/admin-categories-edit").then(
                (m) => m.AdminCategoriesEdit,
              ),
            title: "Edit category - Admin",
          },
          {
            path: "categories/delete/:id",
            loadComponent: () =>
              import("./layout/admin/admin-categories-delete/admin-categories-delete").then(
                (m) => m.AdminCategoriesDelete,
              ),
            title: "Delete category - Admin",
          },
          {
            path: "home-sections",
            canActivate: [permissionGuard("content")],
            loadComponent: () =>
              import("./layout/admin/admin-home-sections-list/admin-home-sections-list").then(
                (m) => m.AdminHomeSectionsList,
              ),
            title: "Home sections - Admin",
          },
          {
            path: "home-sections/add",
            canActivate: [permissionGuard("content")],
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-home-sections-add/admin-home-sections-add").then(
                (m) => m.AdminHomeSectionsAdd,
              ),
            title: "Add home section - Admin",
          },
          {
            path: "home-sections/edit/:id",
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-home-sections-edit/admin-home-sections-edit").then(
                (m) => m.AdminHomeSectionsEdit,
              ),
            title: "Edit home section - Admin",
          },
          {
            path: "home-sections/delete/:id",
            loadComponent: () =>
              import("./layout/admin/admin-home-sections-delete/admin-home-sections-delete").then(
                (m) => m.AdminHomeSectionsDelete,
              ),
            title: "Delete home section - Admin",
          },
          {
            path: "inventory",
            canActivate: [permissionGuard("products")],
            loadComponent: () =>
              import("./layout/admin/admin-inventory/admin-inventory").then(
                (m) => m.AdminInventory,
              ),
            title: "Inventory - Admin",
          },
          {
            path: "orders/:id/packing",
            loadComponent: () =>
              import("./layout/admin/admin-order-print/admin-order-print").then(
                (m) => m.AdminOrderPrint,
              ),
            canActivate: [permissionGuard("orders")],
            data: { mode: "packing" },
            title: "Packing list - Admin",
          },
          {
            path: "orders/:id/label",
            loadComponent: () =>
              import("./layout/admin/admin-order-print/admin-order-print").then(
                (m) => m.AdminOrderPrint,
              ),
            canActivate: [permissionGuard("orders")],
            data: { mode: "label" },
            title: "Delivery label - Admin",
          },
          {
            path: "returns",
            canActivate: [permissionGuard("orders")],
            loadComponent: () =>
              import("./layout/admin/admin-returns/admin-returns").then(
                (m) => m.AdminReturns,
              ),
            title: "Returns - Admin",
          },
          {
            path: "orders",
            canActivate: [permissionGuard("orders")],
            loadComponent: () =>
              import("./layout/admin/admin-orders/admin-orders").then(
                (m) => m.AdminOrders,
              ),
            title: "Orders - Admin",
          },
          {
            path: "analytics",
            canActivate: [permissionGuard("settings")],
            loadComponent: () =>
              import("./layout/admin/admin-analytics/admin-analytics").then(
                (m) => m.AdminAnalytics,
              ),
            title: "Visits - Admin",
          },
          {
            path: "order-feedback",
            canActivate: [permissionGuard("orders")],
            loadComponent: () =>
              import("./layout/admin/admin-order-feedback/admin-order-feedback").then(
                (m) => m.AdminOrderFeedback,
              ),
            title: "Order feedback - Admin",
          },
          {
            path: "reviews",
            canActivate: [permissionGuard("customers")],
            loadComponent: () =>
              import("./layout/admin/admin-reviews/admin-reviews").then(
                (m) => m.AdminReviews,
              ),
            title: "Reviews - Admin",
          },
          {
            path: "messages",
            canActivate: [permissionGuard("customers")],
            loadComponent: () =>
              import("./layout/admin/admin-messages-list/admin-messages-list").then(
                (m) => m.AdminMessagesList,
              ),
            title: "Messages - Admin",
          },
          {
            path: "messages/edit/:id",
            loadComponent: () =>
              import("./layout/admin/admin-messages-edit/admin-messages-edit").then(
                (m) => m.AdminMessagesEdit,
              ),
            title: "Message - Admin",
          },
          {
            path: "messages/delete/:id",
            loadComponent: () =>
              import("./layout/admin/admin-messages-delete/admin-messages-delete").then(
                (m) => m.AdminMessagesDelete,
              ),
            title: "Delete message - Admin",
          },
          {
            path: "gift-cards",
            canActivate: [permissionGuard("orders")],
            loadComponent: () =>
              import("./layout/admin/admin-gift-cards/admin-gift-cards").then(
                (m) => m.AdminGiftCards,
              ),
            title: "Gift cards",
          },
          {
            path: "questions",
            canActivate: [permissionGuard("customers")],
            loadComponent: () =>
              import("./layout/admin/admin-questions/admin-questions").then(
                (m) => m.AdminQuestions,
              ),
            title: "Questions",
          },
          {
            path: "faq",
            canActivate: [permissionGuard("content")],
            loadComponent: () =>
              import("./layout/admin/admin-faq-list/admin-faq-list").then(
                (m) => m.AdminFaqList,
              ),
            title: "FAQ - Admin",
          },
          {
            path: "faq/add",
            canActivate: [permissionGuard("content")],
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-faq-add/admin-faq-add").then(
                (m) => m.AdminFaqAdd,
              ),
            title: "Add question - Admin",
          },
          {
            path: "faq/edit/:id",
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-faq-edit/admin-faq-edit").then(
                (m) => m.AdminFaqEdit,
              ),
            title: "Edit question - Admin",
          },
          {
            path: "faq/delete/:id",
            loadComponent: () =>
              import("./layout/admin/admin-faq-delete/admin-faq-delete").then(
                (m) => m.AdminFaqDelete,
              ),
            title: "Delete question - Admin",
          },
          {
            path: "pages",
            canActivate: [permissionGuard("content")],
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-pages/admin-pages").then(
                (m) => m.AdminPages,
              ),
            title: "Pages - Admin",
          },
          {
            path: "brands",
            canActivate: [permissionGuard("products")],
            loadComponent: () =>
              import("./layout/admin/admin-brands/admin-brands").then(
                (m) => m.AdminBrands,
              ),
            title: "Brands - Admin",
          },
          {
            path: "bundles",
            canActivate: [permissionGuard("products")],
            loadComponent: () =>
              import("./layout/admin/admin-bundles/admin-bundles").then(
                (m) => m.AdminBundles,
              ),
            title: "Bundles - Admin",
          },
          {
            path: "newsletter",
            loadComponent: () =>
              import("./layout/admin/admin-newsletter/admin-newsletter").then(
                (m) => m.AdminNewsletter,
              ),
            canActivate: [permissionGuard("marketing")],
            title: "Offers email - Admin",
          },
          {
            path: "offers",
            canActivate: [permissionGuard("marketing")],
            loadComponent: () =>
              import("./layout/admin/admin-offers/admin-offers").then(
                (m) => m.AdminOffers,
              ),
            title: "Offers - Admin",
          },
          {
            path: "reports",
            canActivate: [permissionGuard("reports")],
            loadComponent: () =>
              import("./layout/admin/admin-reports/admin-reports").then(
                (m) => m.AdminReports,
              ),
            title: "Reports - Admin",
          },
          {
            path: "social",
            canActivate: [permissionGuard("marketing")],
            loadComponent: () =>
              import("./layout/admin/admin-social-list/admin-social-list").then(
                (m) => m.AdminSocialList,
              ),
            title: "Social - Admin",
          },
          {
            path: "social/add",
            canActivate: [permissionGuard("marketing")],
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-social-add/admin-social-add").then(
                (m) => m.AdminSocialAdd,
              ),
            title: "Add social link - Admin",
          },
          {
            path: "social/edit/:id",
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import("./layout/admin/admin-social-edit/admin-social-edit").then(
                (m) => m.AdminSocialEdit,
              ),
            title: "Edit social link - Admin",
          },
          {
            path: "social/delete/:id",
            loadComponent: () =>
              import("./layout/admin/admin-social-delete/admin-social-delete").then(
                (m) => m.AdminSocialDelete,
              ),
            title: "Delete social link - Admin",
          },
          {
            path: "season",
            canActivate: [permissionGuard("settings")],
            loadComponent: () =>
              import("./layout/admin/admin-season/admin-season").then(
                (m) => m.AdminSeason,
              ),
            title: "Season - Admin",
          },
          {
            path: "tax",
            canActivate: [permissionGuard("settings")],
            loadComponent: () =>
              import("./layout/admin/admin-tax/admin-tax").then(
                (m) => m.AdminTax,
              ),
            title: "Tax - Admin",
          },
          {
            path: "audit",
            canActivate: [permissionGuard("reports")],
            loadComponent: () =>
              import("./layout/admin/admin-audit/admin-audit").then(
                (m) => m.AdminAudit,
              ),
            title: "Audit log - Admin",
          },
          {
            path: "report",
            canActivate: [permissionGuard("reports")],
            loadComponent: () =>
              import("./layout/admin/admin-report/admin-report").then(
                (m) => m.AdminReport,
              ),
            title: "Sales report - Admin",
          },
          {
            path: "staff",
            loadComponent: () =>
              import("./layout/admin/admin-staff/admin-staff").then(
                (m) => m.AdminStaff,
              ),
            canActivate: [ownerGuard],
            title: "Staff - Admin",
          },
          {
            path: "settings",
            canActivate: [permissionGuard("settings")],
            loadComponent: () =>
              import("./layout/admin/admin-settings/admin-settings").then(
                (m) => m.AdminSettings,
              ),
            title: "Store settings - Admin",
          },
        ],
      },
    ],
  },
  {
    path: "unauthorized",
    loadComponent: () =>
      import("./shared/unauthorized/unauthorized").then((m) => m.Unauthorized),
    title: "Unauthorized - Store",
  },
  {
    path: "notfound",
    loadComponent: () =>
      import("./shared/notfound/notfound").then((m) => m.Notfound),
    title: "Page not found - Store",
  },
  {
    path: "**",
    loadComponent: () =>
      import("./shared/notfound/notfound").then((m) => m.Notfound),
    title: "Page not found - Store",
  },
];
