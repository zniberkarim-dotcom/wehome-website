/**
 * Services Pro (the packs for private sellers: /services-pro, its footer link, the "Améliorer mes photos" links on /publier,
 * and the home page "Avant / Après WeHome" block). We do not sell the packs yet, so everything is hidden. Nothing is deleted:
 * the page (src/pages/services-pro.tsx), the block (src/components/home/BeforeAfter.tsx) and their texts (svcpro.*, before_after.*,
 * meta.services_pro.* in the three translation files) stay in the code.
 *
 * false = hidden: /services-pro and /services answer a temporary redirect (307) to /publier, for visitors and robots; the page leaves
 *   the sitemap and the server page list (api/_pages.ts); no link points to it; the Avant / Après block is not on the home page.
 * true  = back: the routes serve the page again, it returns to the sitemap and the page list, the links and the block show.
 *
 * This is the only place to edit. Keep this file free of imports: the server functions in /api read it too.
 */
export const SERVICES_PRO_ENABLED = false;
