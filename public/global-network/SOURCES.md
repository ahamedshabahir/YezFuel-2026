# Global opening reference assets

Reference: https://jeskojets.com/ — specifically the `#global` structure supplied by the user, inspected 2026-09-26. This component uses logistics wording selected by the user. UAE location labels were subsequently supplied by the user. Globe arcs remain illustrative and are not claims of company routes.

- `global-title.svg`, `mobile-orbits.svg`, `barcode.svg`: extracted SVG artwork from the user-supplied section markup.
- `globe-map.svg`: https://cdn.prod.website-files.com/68b57ef5ef86011d9b251e8e/68ba0382a28da03b24642636_globe-map.svg
- `globe.webp`: https://cdn.prod.website-files.com/68b57ef5ef86011d9b251e8e/68b964263e6bec5732882c2d_569e84cc4860d163d99dd3d99d2396c9_Globe.webp
- `globe-mask.webp`: https://cdn.prod.website-files.com/68b57ef5ef86011d9b251e8e/68b9c8b02b4d94941ab5dd65_8d74fa6a469abb5d06077c53b4b94ebd_globe-mask.webp
- `globe-over.webp`: https://cdn.prod.website-files.com/68b57ef5ef86011d9b251e8e/68d5c52dbd2b12970456244c_46836cb9ab427d00bf1e97d11516b4cd_globe-over.webp
- `city-mask.webp`: https://cdn.prod.website-files.com/68b57ef5ef86011d9b251e8e/68ba0cf9b40a576c5525e1b4_69c3da491435e6a0ebfadb7d17ee6879_city-mask.webp
- `mobile-city-mask.webp`: https://cdn.prod.website-files.com/68b57ef5ef86011d9b251e8e/68c94a63c15e605bab7729cb_5bd6291efe104f765a556abc0fcd439d_mobile_city-mask.webp

Source availability is not a license grant. No commercial license documents for the reference artwork were supplied. Confirm appropriate client artwork rights before public deployment. All files are local for preview and source continuity; there are no runtime CDN dependencies.

The Three.js renderer, route construction, lifecycle, responsive CSS and timeline are authored for this Astro project. No Webflow/Barba/GSAP/Globe.gl runtime, marketing tracking, external forms, Jesko personal contact information or footer content is included.

The mobile orbit SVG resolves its original inherited `currentColor` to the measured reference color `#7A716E`, allowing equivalent rendering as an external image.

The rendered UAE title is now inline Switzer text in `GlobalNetwork.astro`, retaining the previous cap height, baseline and gradient. The official client-supplied variable WOFF2 is shared across the site; its license is in `public/licenses/Switzer-FFL.txt`. Retired GT America font files were removed. `uae-title.svg` and `global-title.svg` remain only as historical artwork and are not rendered.

Client palette update: `uae-title.svg` now uses the #001D4B-to-#627490 palette with the original gradient offsets. Globe/orbit source files retain their original colors and are tinted at render time by the component’s shared SVG color matrix. `barcode.svg` is retained as an unused source reference; no card renders or requests it.
