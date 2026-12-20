/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { env } from "cloudflare:workers";
import type { EmailMessage } from "./auth.ts";

/**
 * Sends one email. All email of the app goes through this function, so another
 * provider would change only this file.
 */
export async function sendEmail(message: EmailMessage) {
  await env.EMAIL.send({
    from: { email: "login@ariakit.com", name: "Ariakit" },
    ...message,
  });
}
