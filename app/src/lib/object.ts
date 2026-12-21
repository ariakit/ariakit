/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
/** The id of a Stripe field that holds an id, or the object when expanded. */
export function objectId(object: string | { id: string } | null | undefined) {
  if (!object) return null;
  return typeof object === "string" ? object : object.id;
}

/**
 * The value of a key that the record has itself, so that a key from an address,
 * such as `__proto__`, does not read a property of `Object.prototype`.
 */
export function getOwn<T>(
  record: Record<string, T>,
  key: string | null | undefined,
) {
  if (key == null) return undefined;
  if (!Object.hasOwn(record, key)) return undefined;
  return record[key];
}

export function keys<T extends Record<string, unknown>>(object: T) {
  return Object.keys(object) as [keyof T, ...(keyof T)[]];
}

export function nonNullable<T>(value: T) {
  return value != null;
}
