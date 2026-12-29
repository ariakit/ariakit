// The contract between the build of a version, the server, the command line,
// and the MCP server. Data from the network or from a file has a Zod schema
// here.
import { z } from "zod";
import type { EditedAnswer, EditedCode } from "./change-files.ts";
import type { Whole } from "./compose/compose.ts";
import type { Model } from "./compose/model.ts";

// -----------------------------------------------------------------------------
// Names and files
// -----------------------------------------------------------------------------

export const kinds = ["examples", "components", "styles", "utils"] as const;

/**
 * What a file is. Only `examples` has folders inside. `utils` has the helpers
 * that examples import, and the program writes one next to the components.
 *
 * In `components` and `utils` together, no two files have the same name without
 * its ending. The same is true inside `styles`. Examples do not count.
 */
export type Kind = (typeof kinds)[number];

/** The kinds that have a folder of their own in a project. */
export const folderKinds = ["examples", "components", "styles"] as const;

export type FolderKind = (typeof folderKinds)[number];

/**
 * The name of a file in a version, not its path in a project. Under `examples`,
 * it follows the name of the example: `examples/dialog.tsx`,
 * `examples/dialog/side-sheet.tsx`, `examples/navigation/router.tsx`. The file
 * `index.server.ts` of an example becomes `examples/<name>.server.ts`.
 *
 * `placePath` turns it into the path in a project.
 */
export type FileId = `${Kind}/${string}`;

/** What `add` takes: `dialog`, `dialog/side-sheet`, or `ui/dialog`. */
export type Name = string;

// The name of a file or a folder. It starts and ends with a safe character, so
// neither `..` nor a character that Windows refuses can get into a path of the
// project.
const partPattern = /[\w[(@](?:[\w\-.[\]()@]*[\w\])])?/.source;

const fileIdPattern = new RegExp(
  `^(?:components|styles|utils|examples(?:/${partPattern})*)/${partPattern}$`,
);

export const fileIdSchema = z.custom<FileId>(
  (value) => typeof value === "string" && fileIdPattern.test(value),
  "Expected the name of a file in a version",
);

export const nameSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/);

// -----------------------------------------------------------------------------
// One version, as the build writes it and as the server keeps it
// -----------------------------------------------------------------------------
//
// - `versions.json`: `VersionList`
// - `versions/2027-01-14/manifest.json`: `Manifest`
// - `versions/2027-01-14/files.json`: `VersionFiles` of the free examples
// - `versions/2027-01-14/plus/<name>.json`: `VersionFiles` of one Plus example
// - `versions/2027-01-14/docs.json`: `VersionDocs`
// - `versions/2027-01-14/guides.json`: `VersionGuides`, only for a person with
//   Ariakit Plus
// - `versions/2027-01-14/model.json`: `Model` of the free components, from
//   which the program composes the files of a project
// - `versions/2027-01-14/plus-model.json`: `Model` with the rest, when the
//   version has some
//
// The same commit gives the same bytes, and a saved version never changes.
// `versions.json` is the only object that changes. It is written last, and
// `manifest.json` is the last file of a version, so a half upload is no
// version.
//
// The id of a version is the UTC date of its commit. A second one on that day
// ends with `-2`. Nobody sorts or parses the id: `versions.json` has the order.

export interface VersionList {
  format: 1;
  /**
   * Usually the last one. After a rollback, an older one. `update` never moves
   * a project back.
   */
  latest: string;
  /** From the oldest to the newest. */
  versions: { id: string; commit: string }[];
}

export interface Manifest {
  format: 1;
  version: string;
  commit: string;
  groups: Record<string, Group>;
  items: Record<Name, Item>;
  /** The own files of the items, and the files that these import. */
  files: Record<FileId, FileInfo>;
  models: ModelHashes;
  /** The npm name and the range, such as `^0.4.45`. */
  packages: Record<string, string>;
  /**
   * Checked, such as `tailwindcss` with `>=4.3.3`. A program never installs
   * them itself, but the command in the data of `PACKAGES` raises what is too
   * old. Only React before 19 and an older major version of Tailwind CSS are
   * `REQUIREMENT`, and before the first `add`, also a missing one.
   */
  requires: Record<string, string>;
  /**
   * Only what a program cannot find. A name that moved is in the `exports` of
   * another file.
   */
  gone: GoneNames[];
}

/**
 * SHA-256 of the texts of `model.json` and `plus-model.json`, in hex. With it,
 * a program knows whether it has a model already.
 */
export interface ModelHashes {
  free: string;
  plus?: string;
}

export type ModelPart = keyof ModelHashes;

export interface Group {
  title: string;
}

export interface Item {
  type: "example" | "component";
  title: string;
  /**
   * `dialog` for `dialog/side-sheet`, `ui` for components, and `components` for
   * the examples on the component pages.
   */
  group: string;
  /** One sentence that says when to use it. */
  use: string;
  /** An example or a component whose own files need Ariakit Plus. */
  plus?: true;
  /** `list` and `docs` show it, and `add` refuses it with this sentence. */
  readOnly?: string;
  /** Printed after `add`. `next` replaces `any` in a project with Next.js. */
  note?: { any: string; next?: string };
  /**
   * Old names. The server takes them too, and answers with the name of today.
   */
  aliases?: Name[];
  /** A path on the site, such as `/react/recipes/dialog/`. */
  url?: string;
  entry: FileId;
  /**
   * For an example, its own files, the entry first. Two examples can have the
   * same file here, and each one gets its own copy in a project. For a
   * component, its `.tsx` file and then its CSS file, if a project has one.
   */
  own: FileId[];
}

export interface FileInfo {
  /**
   * Each relative import, from the text in the code to the file. The text is
   * the path between the two ids, with its ending.
   */
  imports: Record<string, FileId>;
  /**
   * The file gets `"use client"` when `useClient` in `ariakit.json` is true.
   * True for each `.tsx` file, for each other file that calls a hook or
   * `createContext`, and for each file of ours that uses the code of such a
   * file. Never for a file that ends with `.server.ts`. A `.tsx` file of a
   * read-only example can be a page for the server. So it is true there only
   * when the file has the line in our repository, or calls a hook. The saved
   * text never has the line.
   */
  client?: true;
  /**
   * Keys of `Manifest.packages`. In the manifest of an answer, only the ones of
   * the files that the answer is about are there.
   */
  packages?: string[];
  devPackages?: string[];
  exports: string[];
  license: "MIT" | "Ariakit Plus";
}

export interface GoneNames {
  file: FileId;
  names: string[];
  /** What to use in their place. */
  hint: string;
  /** The first version without them. */
  since: string;
}

export type VersionFiles = Record<FileId, string>;

/** Markdown for each name. */
export type VersionDocs = Record<Name, string>;

/**
 * Markdown for each topic, such as `design`. Each text fits into one answer of
 * the MCP server.
 */
export type VersionGuides = Record<Name, string>;

export const versionListSchema = z.object({
  format: z.literal(1),
  latest: z.string(),
  versions: z.array(z.object({ id: z.string(), commit: z.string() })),
}) satisfies z.ZodType<VersionList>;

const groupSchema = z.object({ title: z.string() });

export const itemSchema = z.object({
  type: z.enum(["example", "component"]),
  title: z.string(),
  group: z.string(),
  use: z.string(),
  plus: z.literal(true).optional(),
  readOnly: z.string().optional(),
  note: z.object({ any: z.string(), next: z.string().optional() }).optional(),
  aliases: z.array(nameSchema).optional(),
  url: z.string().startsWith("/").optional(),
  entry: fileIdSchema,
  own: z.array(fileIdSchema),
}) satisfies z.ZodType<Item>;

export const fileInfoSchema = z.object({
  imports: z.record(z.string().regex(/^\.{1,2}\//), fileIdSchema),
  client: z.literal(true).optional(),
  packages: z.array(z.string()).optional(),
  devPackages: z.array(z.string()).optional(),
  exports: z.array(z.string()),
  license: z.enum(["MIT", "Ariakit Plus"]),
}) satisfies z.ZodType<FileInfo>;

const hashSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const manifestSchema = z.object({
  format: z.literal(1),
  version: z.string(),
  commit: z.string(),
  groups: z.record(z.string(), groupSchema),
  items: z.record(nameSchema, itemSchema),
  files: z.record(fileIdSchema, fileInfoSchema),
  models: z.object({ free: hashSchema, plus: hashSchema.optional() }),
  packages: z.record(z.string(), z.string()),
  requires: z.record(z.string(), z.string()),
  gone: z.array(
    z.object({
      file: fileIdSchema,
      names: z.array(z.string()),
      hint: z.string(),
      since: z.string(),
    }),
  ),
}) satisfies z.ZodType<Manifest>;

export const versionFilesSchema = z.record(
  fileIdSchema,
  z.string(),
) satisfies z.ZodType<VersionFiles>;

export const versionDocsSchema = z.record(
  nameSchema,
  z.string(),
) satisfies z.ZodType<VersionDocs>;

export const versionGuidesSchema = z.record(
  nameSchema,
  z.string(),
) satisfies z.ZodType<VersionGuides>;

// -----------------------------------------------------------------------------
// The project: ariakit.json
// -----------------------------------------------------------------------------

/** A path from the project folder, such as `src/components/ui`. */
export type Folders = Record<FolderKind, string>;

/**
 * The start of an import of our files, such as `@/components/ui` for
 * `@/components/ui/button`. Only the files in the folder of the components have
 * one, because no code imports a stylesheet of ours.
 */
export interface ImportPaths {
  components?: string;
}

/**
 * The program composes our files from `components`. They have only the code
 * that these components need, so nothing here names a file.
 */
export interface ProjectConfig {
  format: 1;
  version: string;
  /** The stylesheet that gets Tailwind CSS, also from another file. */
  css: string;
  folders: Folders;
  /**
   * How our files and the examples import our files. Not there when all imports
   * are relative. The ones in CSS always are.
   */
  imports?: Required<ImportPaths>;
  /**
   * How the files were written. Without it, a new `tsconfig.json` looks like an
   * edit in each file.
   */
  endings: "keep" | "remove";
  /**
   * Whether our files that need it start with `"use client"`. The first `add`
   * writes the answer of the person or the agent. After it, nobody looks at the
   * packages again, because a shared package for a Next.js app has no `next`.
   */
  useClient: boolean;
  /**
   * The names of all components, sorted, one on each line, so that Git can
   * merge two branches. A component that came along with another one is here
   * too, because people can use it, so a later `add` never takes it away.
   */
  components: string[];
  /**
   * The edited style recipes that stay whole, with the ones that merged into
   * each. The files alone do not show it. Not there when it is empty.
   */
  whole?: Whole;
}

/**
 * A path in the project. On Windows, `\` goes into another folder too. The path
 * is also in the imports of our files, where a quote would end it. The command
 * line and the MCP server check each of `AddOptions.folders` with it.
 */
export const projectPathSchema = z
  .string()
  .refine(
    (path) => !/["'\\]|^\/|^[a-z]:|(?:^|\/)\.\.(?:\/|$)/i.test(path),
    "Expected a path from the project folder, with / and without .. or quotes",
  );

/**
 * The stylesheet, which gets our import. Each `add` writes into it, so another
 * file, such as `src/index.tsx`, would break.
 */
export const stylesheetPathSchema = projectPathSchema.refine(
  (path) => /\.css$/i.test(path),
  "Expected a CSS file, such as src/index.css",
);

/**
 * The start of an import, which each of our files gets. The command line and
 * the MCP server check each of `AddOptions.imports` with it.
 */
export const importPathSchema = z
  .string()
  .refine(
    (path) =>
      projectPathSchema.safeParse(path).success &&
      /^[^.\s*][^\s*]*$/.test(path),
    "Expected the start of an import, such as @/components/ui",
  );

// Strict, because a person can edit this file.
export const projectConfigSchema = z.strictObject({
  format: z.literal(1),
  version: z.string(),
  css: stylesheetPathSchema,
  folders: z.strictObject({
    examples: projectPathSchema,
    components: projectPathSchema,
    styles: projectPathSchema,
  }),
  imports: z.strictObject({ components: importPathSchema }).optional(),
  endings: z.enum(["keep", "remove"]),
  useClient: z.boolean(),
  components: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)),
  whole: z.record(z.string(), z.array(z.string())).optional(),
}) satisfies z.ZodType<ProjectConfig>;

/**
 * The default `components` folder of each framework. An existing folder with
 * this name wins. Our files go into `ui` in it, or into `ariakit` when a file
 * with one of our names is there at the first `add`.
 */
export const DEFAULT_COMPONENTS = {
  /** `src/components` when the project has a `src` folder. */
  next: "components",
  vite: "src/components",
  astro: "src/components",
  "react-router": "app/components",
  "tanstack-start": "src/components",
  /** `components` when the project has no `src` folder. */
  other: "src/components",
} as const;

// -----------------------------------------------------------------------------
// The server
// -----------------------------------------------------------------------------
//
// - `POST /api/auth/device/code`: `DeviceCodeAnswer`
// - `POST /api/auth/device/token`: `DeviceTokenAnswer`
// - `GET /api/cli/v1/list?group=&version=`: `ListAnswer`
// - `GET /api/cli/v1/docs?name=&version=`: `DocsAnswer`
// - `GET /api/cli/v1/guide?topic=&version=`: `GuideAnswer`, only with Ariakit
//   Plus
// - `GET /api/cli/v1/files?names=a,b&version=&from=&examples=false`:
//   `FilesAnswer`. `from` is the version of the project, and it only goes with
//   `version`. A `version` that is older than `from` is a `REQUEST`, so an old
//   plan never moves a project back.
// - `GET /api/cli/v1/model?version=&part=`: the text of a `Model`, as saved.
//   `part` is `free` or `plus`, and `plus` needs Ariakit Plus. It is large and
//   never changes, so a program keeps it, and asks only for a hash of
//   `Manifest.models` that it does not have.
// - `GET /api/cli/v1/session`: `SessionAnswer`
// - `DELETE /api/cli/v1/session`: status 204, also after the login ended
// - `GET /api/cli/v1/names`: `NamesAnswer`, without a sign-in
//
// The headers of a request:
//
// - `Authorization: Bearer <token>`
// - `User-Agent: ariakit/3.0.0-beta.1 (macOS)`
// - `X-Ariakit-Client: cli`
//
// The name `ui/*` means all components of the version, also the ones that the
// person cannot have. `examples=false` leaves out the texts of the examples,
// and then a Plus example is no error when all of its components are free.
// Without `version`, the server uses the newest one.

/** The program that asks. */
export type Client = "cli" | "mcp";

export const clientSchema = z.enum(["cli", "mcp"]) satisfies z.ZodType<Client>;

export const CLIENT_HEADER = "X-Ariakit-Client";

/** The client id of the device sign-in. */
export const CLIENT_ID = "ariakit";

/** The most names in one request for files. */
export const MAX_NAMES = 60;

/** For one account, on all of its machines together. */
export const MAX_REQUESTS_PER_MINUTE = 60;

/**
 * The sign-in library sends these. The program never changes
 * `verification_uri`.
 */
export interface DeviceCodeAnswer {
  device_code: string;
  user_code: string;
  verification_uri: string;
  /** With the code in it. */
  verification_uri_complete: string;
  /**
   * In seconds, from the start of the code and not from the click on "Allow".
   */
  expires_in: number;
  /** In seconds. */
  interval: number;
}

export interface DeviceTokenAnswer {
  access_token: string;
  token_type: string;
  /** In seconds. */
  expires_in: number;
}

/**
 * The library also answers with status 429 and only a `message`. That means the
 * same as `slow_down`, with the seconds in the header `X-Retry-After`.
 */
export interface DeviceTokenError {
  error: DeviceTokenErrorCode;
  error_description?: string;
}

export type DeviceTokenErrorCode =
  | "authorization_pending"
  | "slow_down"
  | "access_denied"
  // These two mean that the program must start again.
  | "expired_token"
  | "invalid_grant";

export interface Answer {
  /** The version that the answer is about. */
  version: string;
  /**
   * The newest version for this request. The server never sends one that is
   * older than the asked `version`, also after a rollback. So `latest` equal to
   * `version` means that there is nothing new, and the program compares no ids.
   */
  latest: string;
  /** Printed as it is. */
  notice?: string;
}

export interface ListAnswer extends Answer {
  groups: Record<string, Group>;
  items: ListItem[];
}

export interface ListItem extends Pick<
  Item,
  "type" | "title" | "group" | "plus" | "readOnly"
> {
  name: Name;
  /** Only in a request with `group`. */
  use?: string;
}

export interface FilesAnswer extends Answer {
  /**
   * The manifest, only with the items of the names and with their files. For
   * `ui/*`, `items` has each component, and `gone` is complete. For all other
   * names, `gone` is empty. `models` has only the parts that the person can
   * have.
   */
  manifest: Manifest;
  /** The texts of the examples. The program composes all other files. */
  files: VersionFiles;
}

export interface DocsAnswer extends Answer {
  name: Name;
  /**
   * Markdown, without a hint about `add`. The command line and the MCP server
   * each print their own.
   */
  docs: string;
  /**
   * The files of `Item.own`, as stored. `placeFiles` writes their imports. The
   * server sends none for a component, and the program composes them. Null when
   * the example or the component needs Plus.
   */
  source: VersionFiles | null;
  /**
   * As in `FilesAnswer`, for this item. The packages are the ones of its own
   * files and of all files that they need, also through other ones.
   */
  manifest: Manifest;
  /**
   * The other `ui/` names with a file that an own file of this item imports.
   */
  components: Name[];
}

export interface GuideAnswer extends Answer {
  topic: Name;
  /** Markdown. */
  text: string;
}

export interface SessionAnswer {
  email: string;
  plus: boolean;
}

/** For the site and for a release. It can be 5 minutes old. */
export interface NamesAnswer {
  /** Null before the first saved version. */
  version: string | null;
  commit: string | null;
  /**
   * `read` means that `add` does not take it. Empty before the CLI is public,
   * also when there is a version.
   */
  names: Record<Name, "add" | "read">;
}

export interface ErrorAnswer {
  code: ServerCode;
  message: string;
  /** Always there for `PLUS`. A path on the site, as in `Item.url`. */
  url?: string;
  /**
   * Always there for `UPGRADE` and `PLUS`. When the MCP server itself needs
   * Plus, the command is `list`. When files need Plus, it adds the free items
   * and the free components of each Plus example, or runs `list` if there is
   * nothing to add. For a guide, it is `list` too.
   */
  command?: string;
  /**
   * Always there for `NAME`: the names that neither the asked nor the newest
   * version has. When there is none, the names that only the newest one has.
   */
  names?: Name[];
  /**
   * For `NAME` without `since`, names that are like the unknown ones. For an
   * unknown `group`, groups. For an unknown `topic`, all topics.
   */
  similar?: Name[];
  /**
   * For `NAME`, when the newest version has all names: a later version than the
   * asked one that has them, normally the first one. The newest is the one of
   * `Answer.latest`, so after a rollback, `update` always finds what this
   * promises. Never there for an unknown `group`.
   */
  since?: string;
}

/**
 * The status of each error, in the order in which the server checks them. Only
 * the sentence of a read-only name, also a `REQUEST`, comes after `NAME`, and
 * the `PLUS` of the MCP server comes last. The `PLUS` of a guide comes before
 * `NAME`, so the server never reads the guides for a person without it.
 */
export const serverCodes = {
  SIGN_IN: 401,
  /** More than `MAX_REQUESTS_PER_MINUTE`. */
  LIMIT: 429,
  /**
   * A bad request, or `files` for a read-only name or with an old `version`.
   */
  REQUEST: 400,
  /** Also before the first saved version. */
  VERSION: 404,
  NAME: 404,
  PLUS: 403,
  /**
   * The program is too old for the answer. Also what the program says about an
   * `ariakit.json` with a higher `format`.
   */
  UPGRADE: 426,
  /** Also what the program says about an answer that it cannot read. */
  SERVER: 500,
} as const;

export type ServerCode = keyof typeof serverCodes;

export const deviceCodeAnswerSchema = z.object({
  device_code: z.string(),
  user_code: z.string(),
  verification_uri: z.url(),
  verification_uri_complete: z.url(),
  expires_in: z.number(),
  interval: z.number(),
}) satisfies z.ZodType<DeviceCodeAnswer>;

export const deviceTokenAnswerSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
}) satisfies z.ZodType<DeviceTokenAnswer>;

export const deviceTokenErrorSchema = z.object({
  error: z.enum([
    "authorization_pending",
    "slow_down",
    "access_denied",
    "expired_token",
    "invalid_grant",
  ]),
  error_description: z.string().optional(),
}) satisfies z.ZodType<DeviceTokenError>;

const answerSchema = z.object({
  version: z.string(),
  latest: z.string(),
  notice: z.string().optional(),
}) satisfies z.ZodType<Answer>;

export const listAnswerSchema = answerSchema.extend({
  groups: z.record(z.string(), groupSchema),
  items: z.array(
    itemSchema
      .pick({
        type: true,
        title: true,
        group: true,
        plus: true,
        readOnly: true,
      })
      .extend({ name: nameSchema, use: z.string().optional() }),
  ),
}) satisfies z.ZodType<ListAnswer>;

export const filesAnswerSchema = answerSchema.extend({
  manifest: manifestSchema,
  files: versionFilesSchema,
}) satisfies z.ZodType<FilesAnswer>;

export const docsAnswerSchema = answerSchema.extend({
  name: nameSchema,
  docs: z.string(),
  source: versionFilesSchema.nullable(),
  manifest: manifestSchema,
  components: z.array(nameSchema),
}) satisfies z.ZodType<DocsAnswer>;

export const guideAnswerSchema = answerSchema.extend({
  topic: nameSchema,
  text: z.string(),
}) satisfies z.ZodType<GuideAnswer>;

export const sessionAnswerSchema = z.object({
  email: z.string(),
  plus: z.boolean(),
}) satisfies z.ZodType<SessionAnswer>;

export const namesAnswerSchema = z.object({
  version: z.string().nullable(),
  commit: z.string().nullable(),
  names: z.record(nameSchema, z.enum(["add", "read"])),
}) satisfies z.ZodType<NamesAnswer>;

export const errorAnswerSchema = z.object({
  code: z
    // `Object.keys` returns strings, but these are the keys of a constant.
    .enum(Object.keys(serverCodes) as [ServerCode, ...ServerCode[]])
    // A newer server can have a code that this program does not know. The
    // message still says what is wrong.
    .catch("SERVER"),
  message: z.string(),
  url: z.string().optional(),
  command: z.string().optional(),
  // The unknown names are what the person wrote, so they can be anything.
  names: z.array(z.string()).optional(),
  similar: z.array(nameSchema).optional(),
  since: z.string().optional(),
}) satisfies z.ZodType<ErrorAnswer>;

// -----------------------------------------------------------------------------
// The functions that the command line and the MCP server share
// -----------------------------------------------------------------------------
//
// They print nothing, ask nothing, and never end the process. `PlanUpdate`
// starts the formatter of the project, only through standard input. `message`
// says only what is wrong: the command line and the MCP server each add their
// own next step.

export interface SignIn {
  userCode: string;
  url: string;
  /** In milliseconds, as from `Date.now()`. */
  expiresAt: number;
}

export interface InstallCommand {
  manager: "npm" | "pnpm" | "yarn" | "bun";
  /**
   * One for normal packages and one for dev packages, with each package in
   * quotes.
   */
  commands: string[];
}

export interface Plan {
  /** The absolute path of the project folder. All other paths start there. */
  project: string;
  /**
   * For the answer, such as the license and the page of an example. Empty for
   * `update`.
   */
  items: PlanItem[];
  from: string | null;
  to: string;
  /** The newest version, as `Answer.latest`. */
  latest: string;
  css: string;
  /** From `ariakit.json`, or as the first `add` chose them. */
  folders: Folders;
  /**
   * Each file whose text changes, also `ariakit.json` and the stylesheet.
   * `ChangeProject` writes `ariakit.json` last.
   */
  write: { path: string; text: string; before: string | null }[];
  remove: { path: string; before: string }[];
  /** The files with something of the person that stays, also a merged edit. */
  kept: string[];
  conflicts: Conflict[];
  /**
   * All packages that our files need, also React and Tailwind CSS, from the npm
   * name to the range. Nothing here is compared with the project.
   */
  needs: Record<string, string>;
  /**
   * From the npm name to the range that the project needs. Empty for `mcp`,
   * because an agent compares and installs the packages itself.
   */
  packages: { missing: Record<string, string>; tooOld: Record<string, string> };
  /**
   * Null when there is nothing to install. For `update`, and in the data of
   * `PACKAGES`, it also raises what is too old.
   */
  install: InstallCommand | null;
  notes: { code: NoteCode; path?: string; message: string }[];
}

export interface PlanItem {
  name: Name;
  /** Of the files that are written, so `MIT` when the example is not. */
  license: FileInfo["license"];
  /** The full address. */
  url?: string;
  /** The path of the example in the project. */
  example?: string;
}

export type NoteCode =
  /**
   * A name is in another file now, or a file has another name. The message says
   * where, and that an import line is different, or that the person must check
   * it by hand. For `mcp`, the import lines stay as they are.
   */
  | "MOVED"
  /** A name is gone. The message has the hint of the manifest. */
  | "GONE"
  /**
   * Our code that used something of the person is in another file now, so what
   * the person wrote can have no effect.
   */
  | "UNUSED"
  /** Only the format differs, and the program found no formatter. */
  | "FORMAT"
  /**
   * Components of the project were free, and need Ariakit Plus now. Their files
   * stay. Or `add` leaves out components of `ui/*` that need it.
   */
  | "PLUS"
  /** Our files go into `ariakit`, because `ui` has a file with such a name. */
  | "FOLDER"
  /** Our files start with "use client", because of another package. */
  | "CLIENT"
  /** The `note` of an item. */
  | "NOTE"
  /** Components that nobody asked for came along, because others need them. */
  | "BROUGHT"
  /** What happened to code that the person edited. */
  | "EDITED";

export interface Conflict {
  path: string;
  /**
   * `removed` is a file with an edit of a component that the new version does
   * not have. `mine` keeps it, and `new` deletes it. Without an edit, there is
   * no conflict, and the file is deleted.
   */
  kind: "lines" | "removed";
  /**
   * The side that the file gets. Without it, nobody chose yet, and then there
   * is no plan. For `mcp`, it is always `mine`, and the agent brings in the new
   * lines after the update.
   */
  side?: "mine" | "new";
  /**
   * `line` is the line in the file of the person, or, with a `side`, in the
   * file after the update.
   */
  parts: { line: number; mine: string; new: string }[];
}

/**
 * What comes with an error. A code that is not here has no data. Each `url` is
 * a full address.
 */
export interface ErrorData {
  SIGN_IN: SignIn;
  UPGRADE: { command: string };
  PLUS: { url: string; command: string };
  NAME: { unknown: Name[]; similar: Name[] };
  NEEDS_UPDATE: { names: Name[]; since: string };
  /**
   * The packages of the monorepo that have React, as paths from `project`. For
   * `update`, only the ones with an `ariakit.json`.
   */
  PROJECT: { packages?: string[] };
  CSS: { found: string[] };
  /**
   * What is missing. When this is Tailwind CSS, `packages` are the ones of the
   * monorepo that have it and React, as paths from `project`. `url` is the
   * guide of Tailwind CSS for the framework of the project, or its upgrade
   * guide.
   */
  REQUIREMENT: { missing: string[]; packages?: string[]; url?: string };
  EXISTS: { paths: string[] };
  PACKAGES: Plan;
  CONFLICT: Plan;
  /** `names` are the components to add. */
  EDITED: { names: Name[]; edited: EditedCode[] };
}

export type ProjectCode =
  /** No `package.json`, or the root of a monorepo. */
  | "PROJECT"
  /**
   * No React or Tailwind CSS at all before the first `add`, React before 19, or
   * an older major version of Tailwind CSS. The files of a project for Tailwind
   * CSS 3 must change first, so a newer package alone would break it.
   */
  | "REQUIREMENT"
  /**
   * `ariakit.json` is broken, `update` without it, or `css` or `folders` that
   * differ from it. A newer one is `UPGRADE`.
   */
  | "CONFIG"
  /** No stylesheet, or more than one. */
  | "CSS"
  /**
   * A file of somebody else is where a component file must go. An example file
   * that exists is kept.
   */
  | "EXISTS"
  /**
   * For `add`, an installed package or Tailwind CSS is too old. For `update`,
   * only something in `Manifest.requires`, because it raises the other packages
   * itself.
   */
  | "PACKAGES"
  /** The name is newer than the project. */
  | "NEEDS_UPDATE"
  | "CONFLICT"
  /**
   * `add` must take code apart that the person edited, and nobody said how. It
   * never happens for `mcp`.
   */
  | "EDITED"
  /**
   * A file changed between the plan and the write, and no call of ours did it.
   */
  | "CHANGED"
  /** Another call changes this project. */
  | "BUSY"
  /** The package manager failed, and nothing was written. */
  | "INSTALL"
  /**
   * A file could not be read or written. The message has its path and the
   * reason. What this call changed before is as it was. When that fails too, the
   * message has these paths.
   */
  | "WRITE"
  | "NETWORK";

export type Code = ServerCode | ProjectCode;

type ErrorResult<C extends Code> = {
  ok: false;
  code: C;
  message: string;
  notice?: string;
} & (C extends keyof ErrorData ? { data: ErrorData[C] } : unknown);

/**
 * `ok: true` means that the plan can be written. A dry run with a conflict is
 * `ok: false` too. `notice` is the one of the last answer of the server.
 */
export type Result<T> =
  | { ok: true; value: T; notice?: string }
  | { [C in Code]: ErrorResult<C> }[Code];

export interface AddOptions {
  /** An example is written only for `cli`. */
  client: Client;
  names: Name[];
  /**
   * Absolute, with a `package.json`. No shared function looks for the project
   * in a parent folder. The command does that before.
   */
  project: string;
  /**
   * Only for the first `add`. After it, another value than the one in
   * `ariakit.json` is `CONFIG`. Checked with `stylesheetPathSchema`.
   */
  css?: string;
  /** The same rules as for `css`, but checked with `projectPathSchema`. */
  folders?: Partial<Folders>;
  /**
   * The same rules as for `css`, but checked with `importPathSchema`. The first
   * `add` needs the folder too, because the two have to fit.
   */
  imports?: ImportPaths;
  /**
   * The same rules as for `css`. Without it, the first `add` looks for `next`
   * in the `package.json`, and for `cli` also in the other packages of the
   * monorepo.
   */
  useClient?: boolean;
  /**
   * What happens to edited code that must come apart. `keep` leaves it whole,
   * so the project has some code twice. `split` moves the shared code out, and
   * the edits stay. An edit without a place after that keeps its code whole
   * too. Without it, `cli` fails with `EDITED`, and `mcp` splits.
   */
  edited?: EditedAnswer;
  /** When it aborts, the promise rejects with its reason. */
  signal?: AbortSignal;
}

export interface UpdateOptions {
  client: Client;
  project: string;
  /** The version of a plan that the person saw. */
  version?: string;
  /**
   * Paths as in `Conflict.path`. The last part alone works when only one
   * conflict has it. Not for `mcp`, as `Conflict.side` says.
   */
  mine?: string[];
  new?: string[];
  /**
   * A plan with the same `mine` and `new` was there already. A file of them
   * without a conflict is then no mistake, because the person can solve one
   * while a question is open.
   */
  isRetry?: boolean;
  /** The side of each conflict that is not in `mine` or `new`. */
  rest?: Conflict["side"];
  /**
   * The side of a conflict that the other options leave open. Only for the
   * questions in the terminal: an answer counts for the lines that the person
   * saw, and they can edit a file while a question is open.
   */
  getSide?: (conflict: Conflict) => Conflict["side"];
  /** When it aborts, the promise rejects with its reason. */
  signal?: AbortSignal;
}

/**
 * One check, and it never waits. Without a login, it starts one, or goes on
 * with `pending`. The functions below make their request with the saved login
 * first. They do this check only without a login, or when the server refuses
 * it.
 *
 * When the person did not allow the code, or it is too old, the same call
 * starts a new one. The result is `SIGN_IN` with the new `userCode`, and
 * `message` says why. A program that waits stops when `userCode` changes.
 */
export type ContinueSignIn = (client: Client) => Promise<Result<SessionAnswer>>;

/**
 * With `project`, for the version of the project. Without `ariakit.json` there,
 * for the newest one, and that is no error.
 */
export type GetList = (options: {
  client: Client;
  group?: string;
  project?: string;
  /** When it aborts, the promise rejects with its reason. */
  signal?: AbortSignal;
}) => Promise<Result<ListAnswer>>;

/** An answer with the source as `add` writes it. */
export interface ComposedDocs extends DocsAnswer {
  /**
   * What the source comes from. Not there without `hasSource`, or when the
   * person cannot have the source.
   */
  model?: Model;
}

/** `project` and `signal` work as in `GetList`. */
export type GetDocs = (options: {
  client: Client;
  name: Name;
  project?: string;
  /** Without it, the answer only has the docs. */
  hasSource?: boolean;
  signal?: AbortSignal;
}) => Promise<Result<ComposedDocs>>;

/**
 * Always from the newest version, because a guide does not depend on the files
 * of a project. `signal` works as in `GetList`.
 */
export type GetGuide = (options: {
  client: Client;
  topic: Name;
  signal?: AbortSignal;
}) => Promise<Result<GuideAnswer>>;

export type PlanAdd = (options: AddOptions) => Promise<Result<Plan>>;

export type PlanUpdate = (options: UpdateOptions) => Promise<Result<Plan>>;

/**
 * Makes the plan and writes it, all or nothing. It holds the lock of the
 * project from the plan to the last file, so that two calls at once both work,
 * one after the other. After a failure, all files are as before, also
 * `package.json` and the lock file. `ariakit.json` is the last file.
 *
 * `install` is only for the terminal. There, a second call waits while the
 * first one lives, for at most 5 minutes. Without `install`, it waits 10
 * seconds. Then the result is `BUSY`.
 *
 * When `signal` aborts, all files are as before too, and the promise rejects
 * with the reason of the signal.
 */
export type ChangeProject = (params: {
  project: string;
  plan: () => Promise<Result<Plan>>;
  install?: (command: InstallCommand) => Promise<boolean>;
  signal?: AbortSignal;
}) => Promise<Result<Plan>>;

// -----------------------------------------------------------------------------
// The login file
// -----------------------------------------------------------------------------

/**
 * `~/.config/ariakit/login.json`, which only the person can read.
 * `XDG_CONFIG_HOME` replaces `~/.config` on each system. On Windows without it,
 * `%APPDATA%/ariakit/login.json`.
 */
export interface LoginFile {
  format: 1;
  /**
   * One login for each origin, so a token never goes to another one. The key
   * `https://ariakit.com` is also the one for `https://next.ariakit.com`.
   */
  logins: Record<string, { token?: string; pending?: PendingSignIn }>;
}

export interface PendingSignIn {
  deviceCode: string;
  userCode: string;
  url: string;
  /** In milliseconds, as from `Date.now()`. */
  expiresAt: number;
  /** In seconds. */
  interval: number;
  /** In milliseconds, as from `Date.now()`. */
  nextCheckAt: number;
}

export const loginFileSchema = z.object({
  format: z.literal(1),
  logins: z.record(
    z.string(),
    z.object({
      token: z.string().optional(),
      pending: z
        .object({
          deviceCode: z.string(),
          userCode: z.string(),
          url: z.string(),
          expiresAt: z.number(),
          interval: z.number(),
          nextCheckAt: z.number(),
        })
        .optional(),
    }),
  ),
}) satisfies z.ZodType<LoginFile>;

// -----------------------------------------------------------------------------
// The command line
// -----------------------------------------------------------------------------
//
// - Exit 0: all done.
// - Exit 1: something is wrong, and nothing was written. The codes are REQUEST,
//   VERSION, NAME, LIMIT, SERVER, PROJECT, REQUIREMENT, CONFIG, EXISTS,
//   CHANGED, BUSY, INSTALL, WRITE, and NETWORK. Only a WRITE with the paths of
//   files that could not go back means that something changed.
// - Exit 2: a person must act first. The codes are UPGRADE, SIGN_IN, PLUS, CSS,
//   PACKAGES, NEEDS_UPDATE, CONFLICT, and EDITED.
// - When a full disk takes the output, exit 0 and 2 become 1. Only a command
//   that already changed something, such as `add`, still ends with 0.
// - Exit 130: somebody pressed Ctrl+C. All files of the project are as before,
//   and there is no `Result`. When the last file is there already, the command
//   ends as usual.
//
// `--json` prints one `Result` on stdout. Everything else goes to stderr. For
// `add` and `update`, the plan has no `text` and no `before`, because that
// would be megabytes. With `--dry-run`, it has them.
//
// `ARIAKIT_URL` changes the address of the server, for tests. It is read only
// from the environment.
