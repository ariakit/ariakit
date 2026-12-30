/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
export type EnvironmentId = "production" | "preview";

export interface Environment {
  id: EnvironmentId;
  label: string;
  /** The start of each address of the environment, such as `/preview`. */
  basePath: string;
}

export const environmentIds = ["production", "preview"] as const;

/**
 * Production is the default, at the root. Preview is the database of
 * preview.ariakit.com and the previews of pull requests, with test people only.
 */
export const environments: Record<EnvironmentId, Environment> = {
  production: { id: "production", label: "Production", basePath: "" },
  preview: { id: "preview", label: "Preview", basePath: "/preview" },
};

/**
 * The environment of the `env` parameter of each route in src/pages/[...env]:
 * none for production, and `preview` for preview. Returns `undefined` for any
 * other start of the address, such as `/other/log`.
 */
export function getEnvironment(param: string | undefined) {
  if (param === undefined) return environments.production;
  if (param === "preview") return environments.preview;
  return undefined;
}

/** The same page in another environment. */
export function switchEnvironment(
  path: string,
  from: Environment,
  to: Environment,
) {
  const rest = from.basePath ? path.slice(from.basePath.length) : path;
  // An account, a purchase, or a team of one database does not exist in the
  // other.
  const page =
    rest.match(/^\/(log|purchases|prices|promotions)\/?/)?.[0] ?? "/";
  return `${to.basePath}${page}`;
}
