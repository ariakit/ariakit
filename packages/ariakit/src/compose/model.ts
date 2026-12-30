// The model of our UI components. The build of a version writes it, and the
// program composes the files of a project from it. It has the source cut into
// units, so that the program needs no parser.
//
// A saved version never changes, and a project can have an old one. So the
// composer must give the same files for a model of today forever. Something
// that changes them needs a new `format` here, and the composer then keeps the
// old way for the old one.
import { z } from "zod";

/** A place in a text that names a unit or an import of a package. */
export interface CodeName {
  start: number;
  end: number;
  /** The key of a unit, or the key of an external import. */
  target: string;
  /** Whether only the types use it. */
  type?: true;
  /**
   * A type that must be exactly this one, such as in `RecipeLike<typeof x>`.
   */
  exact?: true;
  /**
   * It is in a value that a function of a style recipe returns. TypeScript
   * needs the type of that value for the type of the style recipe.
   */
  returned?: true;
  /**
   * `{ name }`, which needs `{ name: other }` when the unit gets a new name.
   */
  shorthand?: true;
}

export interface Code {
  text: string;
  names: CodeName[];
}

/** One entry of a list of classes, with the comment above it. */
export interface Part {
  comment: string;
  code: Code;
}

/** A condition, with the text of its opposite. */
export interface Condition {
  yes: Code;
  no: Code;
  /** The text without a negation, to find the same test twice. */
  key: string;
  /** False when `yes` is the negation of `key`. */
  positive: boolean;
  /** What it says about `defaultValue`, when it tests only that. */
  test?: DefaultTest;
  /** What it says about one variant, when it tests only that. */
  check?: VariantCheck;
}

export interface VariantCheck {
  variant: string;
  operator: "true" | "false" | "null" | "not-null" | "is" | "is-not";
  literal?: string;
}

export interface DefaultTest {
  operator: "null" | "not-null" | "is" | "is-not";
  /** The source of the literal to compare with. */
  literal?: string;
}

export type Value =
  /** `return defaultValue` */
  | { type: "pass" }
  | { type: "literal"; text: string }
  /** `return defaultValue ?? other` */
  | { type: "fallback"; code: Code; literal?: string }
  /** Another expression. `reads` says that it reads `defaultValue`. */
  | { type: "expression"; code: Code; reads: boolean };

export type Statement =
  | {
      type: "if";
      comment: string;
      condition: Condition;
      body: Statement[];
      /** Only merged code has it. */
      otherwise?: Statement[];
    }
  | { type: "return"; comment: string; value?: Value }
  | {
      type: "code";
      comment: string;
      code: Code;
      declares: string[];
      /** It can return from a place that we do not read, such as a `switch`. */
      opaque?: true;
    };

export type VariantShape = "function" | "map" | "class" | "null";

export interface MapEntry {
  key: string;
  comment: string;
  /** Null disables the inherited value. */
  parts: Part[] | null;
  /** False when the value has a style, so its classes cannot join others. */
  joins: boolean;
}

export interface VariantMember {
  /** The name of the variant, or of the unit of a spread. */
  key: string;
  doc: string;
  shape: VariantShape | "spread";
  /** The member as it is in the source. */
  code: Code;
  /** The entries of a map. */
  entries?: MapEntry[];
  /** The classes of a shorthand. */
  parts?: Part[];
  /** The unit that has the value, as in `$size: slotSizeClasses`. */
  unit?: string;
}

export interface DefaultMember {
  key: string;
  comment: string;
  shape: "static" | "function" | "reference";
  /** The member as it is in the source. */
  code: Code;
  /** The value of a static default, or the reference. */
  value: Code;
  body?: Statement[];
}

export interface Recipe {
  extends: string[];
  classes: Part[];
  style?: Code;
  variants: VariantMember[];
  defaults: DefaultMember[];
  refine?: Statement[];
  /**
   * All values that a variant takes, as literals. Only for the variants that
   * the source compares with a literal, and that take a closed set.
   */
  accepts?: Record<string, string[]>;
}

export type UnitKind =
  | "recipe"
  | "alias"
  | "const"
  | "function"
  | "type"
  /** `export type { Name } from "package"` */
  | "reexport";

export interface Unit {
  key: string;
  /**
   * No other unit and no import of a package has it, so a helper can have
   * another name in `code`, as in our source.
   */
  name: string;
  /** Such as `styles/control.ts`. */
  module: string;
  kind: UnitKind;
  exported: boolean;
  /** The comments above it. */
  doc: string;
  code: Code;
  callsHook?: true;
  /** The unit needs Ariakit Plus. */
  plus?: true;
  recipe?: Recipe;
  /** The style recipe that an alias names. */
  alias?: string;
  /** The members of an object that a style recipe spreads. */
  members?: VariantMember[];
}

export interface ExternalImport {
  module: string;
  /** `*` for a namespace. */
  imported: string;
  local: string;
}

export interface CssUnit {
  key: string;
  /** Such as `control.css`. */
  file: string;
  kind:
    | "utility"
    | "variant"
    | "property"
    | "keyframes"
    | "root"
    | "theme"
    | "global";
  /** The names that it declares, without the kind. */
  declares: string[];
  comment: string;
  text: string;
  /** The first unit of the group that shares one comment. */
  group?: string;
  uses: string[];
  /** The unit needs Ariakit Plus. */
  plus?: true;
}

export interface PublicName {
  /** The key of its unit. */
  key: string;
  component: string;
}

export interface Model {
  format: 1;
  /** In the order in which they load. */
  modules: string[];
  units: Unit[];
  externals: Record<string, ExternalImport>;
  css: CssUnit[];
  /** The names of the components, such as `button`. */
  components: string[];
  /**
   * What our examples import that is no part of a component: a style recipe,
   * such as `frame`, or a helper. A project exports it as soon as it has the
   * component, so that a later `add` breaks no example.
   */
  publicNames: PublicName[];
  /**
   * The utilities that our examples use by themselves. Each project has them.
   */
  publicCss: string[];
}

/**
 * The free part of a model and the one that needs Ariakit Plus, as one. The
 * build cuts it into the two.
 */
export function joinModels(free: Model, plus: Model): Model {
  return {
    format: free.format,
    // The free ones come first in the whole model too.
    modules: [...free.modules, ...plus.modules],
    units: [...free.units, ...plus.units],
    externals: { ...free.externals, ...plus.externals },
    css: [...free.css, ...plus.css],
    components: [...free.components, ...plus.components].sort(),
    publicNames: [...free.publicNames, ...plus.publicNames],
    publicCss: [...free.publicCss, ...plus.publicCss],
  };
}

/**
 * Checks only the outline. The build made the rest with the types above, and a
 * full check of more than a thousand units takes longer than composing them.
 */
export const modelSchema = z.custom<Model>((value) => {
  const outline = z.object({
    format: z.literal(1),
    modules: z.array(z.string()),
    units: z.array(z.looseObject({ key: z.string(), module: z.string() })),
    externals: z.record(z.string(), z.object({ module: z.string() })),
    css: z.array(z.looseObject({ key: z.string(), file: z.string() })),
    components: z.array(z.string()),
    publicNames: z.array(z.object({ key: z.string(), component: z.string() })),
    publicCss: z.array(z.string()),
  });
  return outline.safeParse(value).success;
}, "Expected the model of a version");
