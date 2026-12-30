import { browserslistToTargets, transform } from "lightningcss";

// The default targets of Next.js.
// https://github.com/vercel/next.js/blob/canary/packages/next/src/shared/lib/modern-browserslist-target.js
const targets = browserslistToTargets([
  "chrome 111",
  "edge 111",
  "firefox 111",
  "safari 16.4",
]);

/** Rewrites CSS for older browsers, as the production build of Next.js does. */
export function lowerCss(css: string) {
  const { code } = transform({
    filename: "style.css",
    code: new TextEncoder().encode(css),
    targets,
  });
  return new TextDecoder().decode(code);
}
