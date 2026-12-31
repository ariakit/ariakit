/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { LucideIcon } from "lucide-react";
import {
  AppWindow,
  ArrowUp01,
  ChevronsRight,
  CircleDot,
  CircleUser,
  CodeXml,
  Compass,
  Copy,
  Ellipsis,
  FolderClosed,
  GalleryHorizontal,
  Grid3x3,
  Info,
  List,
  ListFilter,
  MessageSquareText,
  PanelsTopLeft,
  SlidersHorizontal,
  SquareCheck,
  SquareDashed,
  Table,
  TableOfContents,
  Tag,
  TextCursorInput,
  TextQuote,
  ToggleRight,
} from "lucide-react";

/**
 * The icons that a recipe can set in its frontmatter `icon`, by their Lucide
 * name. The site navigation shows the icon before the recipe link label.
 */
export const recipeIcons = {
  "app-window": AppWindow,
  "arrow-up-0-1": ArrowUp01,
  "chevrons-right": ChevronsRight,
  "circle-dot": CircleDot,
  "circle-user": CircleUser,
  "code-xml": CodeXml,
  compass: Compass,
  copy: Copy,
  ellipsis: Ellipsis,
  "folder-closed": FolderClosed,
  "gallery-horizontal": GalleryHorizontal,
  "grid-3x3": Grid3x3,
  info: Info,
  list: List,
  "list-filter": ListFilter,
  "message-square-text": MessageSquareText,
  "panels-top-left": PanelsTopLeft,
  "sliders-horizontal": SlidersHorizontal,
  "square-check": SquareCheck,
  "square-dashed": SquareDashed,
  table: Table,
  "table-of-contents": TableOfContents,
  tag: Tag,
  "text-cursor-input": TextCursorInput,
  "text-quote": TextQuote,
  "toggle-right": ToggleRight,
} satisfies Record<string, LucideIcon>;

export type RecipeIcon = keyof typeof recipeIcons;
