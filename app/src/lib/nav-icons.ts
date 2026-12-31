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
  Ban,
  ChevronsRight,
  CircleDot,
  CircleUser,
  CodeXml,
  Compass,
  Contrast,
  Copy,
  Droplet,
  Ellipsis,
  Expand,
  FolderClosed,
  Frame,
  GalleryHorizontal,
  Grid3x3,
  Info,
  Layers,
  Lightbulb,
  List,
  ListFilter,
  MessageSquareText,
  MousePointerClick,
  Paintbrush,
  Palette,
  PanelsTopLeft,
  Plus,
  Replace,
  Rocket,
  Scan,
  SeparatorHorizontal,
  SlidersHorizontal,
  Square,
  SquareCheck,
  SquareDashed,
  SquareTerminal,
  Table,
  TableOfContents,
  Tag,
  TextCursorInput,
  TextQuote,
  ToggleRight,
  Type,
} from "lucide-react";

/**
 * The icons that a page can set in its frontmatter `icon`, by their Lucide
 * name. The site navigation shows the icon before the label of the link.
 */
export const navIcons = {
  "app-window": AppWindow,
  "arrow-up-0-1": ArrowUp01,
  ban: Ban,
  "chevrons-right": ChevronsRight,
  "circle-dot": CircleDot,
  "circle-user": CircleUser,
  "code-xml": CodeXml,
  compass: Compass,
  contrast: Contrast,
  copy: Copy,
  droplet: Droplet,
  ellipsis: Ellipsis,
  expand: Expand,
  "folder-closed": FolderClosed,
  frame: Frame,
  "gallery-horizontal": GalleryHorizontal,
  "grid-3x3": Grid3x3,
  info: Info,
  layers: Layers,
  lightbulb: Lightbulb,
  list: List,
  "list-filter": ListFilter,
  "message-square-text": MessageSquareText,
  "mouse-pointer-click": MousePointerClick,
  paintbrush: Paintbrush,
  palette: Palette,
  "panels-top-left": PanelsTopLeft,
  plus: Plus,
  replace: Replace,
  rocket: Rocket,
  scan: Scan,
  "separator-horizontal": SeparatorHorizontal,
  "sliders-horizontal": SlidersHorizontal,
  square: Square,
  "square-check": SquareCheck,
  "square-dashed": SquareDashed,
  "square-terminal": SquareTerminal,
  table: Table,
  "table-of-contents": TableOfContents,
  tag: Tag,
  "text-cursor-input": TextCursorInput,
  "text-quote": TextQuote,
  "toggle-right": ToggleRight,
  type: Type,
} satisfies Record<string, LucideIcon>;

export type NavIcon = keyof typeof navIcons;
