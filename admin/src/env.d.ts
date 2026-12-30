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

declare namespace App {
  // src/middleware.ts sets these for each page.
  interface Locals {
    /** The address that Cloudflare Access confirmed. */
    staffEmail: string;
    environment: import("./environments.ts").Environment;
    /** The address of the page, with the prefix of its environment. */
    path: string;
  }
}
