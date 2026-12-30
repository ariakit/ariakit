/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
/// <reference types="astro/client" />

declare module "@fontsource-variable/inter";

declare module "*?source" {
  const source: import("./src/lib/source.ts").Source;
  export default source;
}

// A checkout without the private folder doesn't have these files, and their
// values are `any`. A file that is there wins over this. A type can't come from
// a missing file, so use `ComponentProps<typeof Component>` in place of its
// props. See `src/lib/plus-missing.ts`.
declare module "#app/plus/*";

type Framework = import("./src/lib/schemas.ts").Framework;

declare namespace App {
  interface Locals {
    framework?: Framework;
    /** Whether the page is the isolated page of a preview. */
    previewIsolated?: boolean;
    reference?: string;
    /**
     * The ids of the preview cards in the page gallery by preview id, which the
     * layout picks before the page renders.
     */
    galleryIds?: Map<string, string>;
    /**
     * The places of the preview cards in the gallery grid by preview id, which
     * the layout computes before the page renders.
     */
    galleryTiles?: Map<string, import("./src/lib/app.ts").AppGalleryTile>;
    /**
     * Whether the tiles of the page gallery have bounding boxes: a square on
     * each outer corner, on the lines of the grid. Recipe pages set it.
     */
    galleryBoundingBoxes?: boolean;
    /**
     * Whether an inline preview card of the page has rendered the script that
     * the inline cards after it call. See `previewInlineWidthScript`.
     */
    previewInlineWidthScript?: boolean;
  }
}

declare interface ImportMetaEnv {
  readonly NEXTJS_PORT?: string;
  /**
   * The Next.js deployment that a Workers Preview of the app redirects Next.js
   * previews to. The preview deploy workflow sets it as a Preview secret.
   */
  readonly NEXTJS_URL?: string;
}

declare interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// TODO: Remove once `cf workers types` emits a config import that resolves in
// this nodenext project. Its extensionless `../../cloudflare.config` import
// fails, so the generated binding types are `any`.
type CloudflareConfigEnv = import("cf/config").InferEnv<
  import("cf/config").UnwrapConfig<
    import("cf/config").UnwrapConfig<
      typeof import("./cloudflare.config.ts").default
    >["worker"]
  >
>;

declare namespace Cloudflare {
  interface Env extends ImportMetaEnv, CloudflareConfigEnv {}
}

declare namespace astroHTML.JSX {
  interface ButtonHTMLAttributes {
    command?:
      | "show-modal"
      | "close"
      | "request-close"
      | "show-popover"
      | "hide-popover"
      | "toggle-popover"
      | `--${string}`;
    commandfor?: string;
  }
}
