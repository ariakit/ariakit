import { version } from "./version.ts";

// During the beta, `latest` is the old package with React components.
const tag = version.includes("-") ? "beta" : "latest";

/**
 * How a person starts this program. The local version of this repository
 * replaces this file.
 */
export const programCommand = `npx ariakit@${tag}`;
