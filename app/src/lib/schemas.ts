/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { z } from "zod";
import { frameworks } from "./framework.ts";
import { keys } from "./object.ts";
import { recipeCategories } from "./recipe-categories.ts";

export const FRAMEWORKS = keys(frameworks);
export const FrameworkSchema = z.enum(FRAMEWORKS);
export type Framework = z.infer<typeof FrameworkSchema>;

export const RECIPE_CATEGORIES = keys(recipeCategories);

const ReferenceExampleSchema = z.object({
  description: z.string(),
  language: z.string(),
  meta: z.string(),
  code: z.string(),
});

const BaseReferencePropSchema = z.object({
  name: z.string(),
  type: z.string(),
  description: z.string(),
  optional: z.boolean(),
  defaultValue: z.string().optional(),
  deprecated: z.union([z.string(), z.boolean()]),
  examples: ReferenceExampleSchema.array(),
  liveExamples: z.array(z.string()),
});

export const ReferencePropSchema = BaseReferencePropSchema.extend({
  props: BaseReferencePropSchema.array().optional(),
});

export type ReferenceProp = z.infer<typeof ReferencePropSchema>;

const ReferenceReturnValueSchema = z.object({
  type: z.string(),
  description: z.string(),
  props: ReferencePropSchema.array().optional(),
});

export const ReferenceSchema = z.object({
  name: z.string(),
  component: z.string(),
  kind: z.enum(["component", "function", "store"]),
  framework: FrameworkSchema,
  description: z.string(),
  deprecated: z.union([z.string(), z.boolean()]),
  examples: ReferenceExampleSchema.array(),
  liveExamples: z.array(z.string()),
  state: ReferencePropSchema.array(),
  params: ReferencePropSchema.array(),
  returnValue: ReferenceReturnValueSchema.optional(),
});

export type Reference = z.infer<typeof ReferenceSchema>;
