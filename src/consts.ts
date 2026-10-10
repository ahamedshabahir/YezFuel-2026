/** Site name. Appended to every page title and used as `og:site_name`. */
export const SITE_NAME = "YEZ Fuel";
/** Fallback meta description for pages that don't set their own. */
export const SITE_DESCRIPTION =
  "Reliable fuel supply across the UAE, with marine bunkering, petroleum import and export, retail diesel and fuel transportation.";
/** Canonical origin. Resolves canonical URLs, social images, and the sitemap. */
export const SITE_URL =
  import.meta.env.PUBLIC_SITE_URL ||
  (process.env.NETLIFY === "true" && process.env.URL) ||
  "https://www.yezfuel.com";
/** BCP 47 locale tag used to format dates and numbers. */
export const SITE_LOCALE = "en-US";
/** Routes excluded from search and the sitemap. Surrounding slashes are ignored. */
export const NOINDEX_ROUTES: string[] = [
  "/404",
  "/style-guide",
  "/example-components",
];
