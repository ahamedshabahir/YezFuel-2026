// Every hero asset is local and respects Astro deployments under a base path.
export const asset = path => `${(import.meta.env?.BASE_URL || '/')}ocean-hero/${path.replace(/^\//, '')}`;
