import type { z } from "zod";
import { request } from "./api.ts";
import { readConfig } from "./config.ts";
import type {
  Answer,
  Client,
  FilesAnswer,
  GetDocs,
  GetGuide,
  GetList,
  Name,
  Result,
} from "./protocol.ts";
import {
  docsAnswerSchema,
  filesAnswerSchema,
  guideAnswerSchema,
  listAnswerSchema,
} from "./protocol.ts";
import { requestWithLogin } from "./sign-in.ts";

type Search = Record<string, string | undefined>;

interface RequestAnswerParams<T extends Answer> {
  client: Client;
  /** Such as `list`. */
  name: string;
  search: Search;
  /**
   * Asks for the version of this project, or for the newest one without one.
   */
  project?: string;
  schema: z.ZodType<T>;
  signal?: AbortSignal;
}

function getPath(name: string, search: Search) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value == null) continue;
    params.set(key, value);
  }
  return `/api/cli/v1/${name}?${params}`;
}

/** Sends one request with the login of the person. */
async function requestAnswer<T extends Answer>({
  client,
  name,
  search,
  project,
  schema,
  signal,
}: RequestAnswerParams<T>): Promise<Result<T>> {
  const config = project == null ? undefined : readConfig(project);
  if (config?.ok === false) return config;
  const version = config?.value?.version;
  const path = getPath(name, { version, ...search });
  const answer = await requestWithLogin({ client, signal }, (token) =>
    request({ client, path, token, signal }, schema),
  );
  if (!answer.ok) return answer;
  return { ...answer, notice: answer.value.notice };
}

export async function getList({
  client,
  group,
  project,
  signal,
}: Parameters<GetList>[0]): ReturnType<GetList> {
  return requestAnswer({
    client,
    name: "list",
    search: { group },
    project,
    schema: listAnswerSchema,
    signal,
  });
}

export async function getDocs({
  client,
  name,
  project,
  signal,
}: Parameters<GetDocs>[0]): ReturnType<GetDocs> {
  return requestAnswer({
    client,
    name: "docs",
    search: { name },
    project,
    schema: docsAnswerSchema,
    signal,
  });
}

export async function getGuide({
  client,
  topic,
  signal,
}: Parameters<GetGuide>[0]): ReturnType<GetGuide> {
  return requestAnswer({
    client,
    name: "guide",
    search: { topic },
    schema: guideAnswerSchema,
    signal,
  });
}

export interface GetFilesParams {
  client: Client;
  /** `ui/*` means all component files. At most `MAX_NAMES`. */
  names: Name[];
  /** Without it, the newest one. */
  version?: string;
  /** The version of the project. It only goes with `version`. */
  from?: string;
  /** False leaves out the files under `examples/`. */
  examples?: boolean;
  /** When it aborts, the promise rejects with its reason. */
  signal?: AbortSignal;
}

export async function getFiles({
  client,
  names,
  version,
  from,
  examples = true,
  signal,
}: GetFilesParams): Promise<Result<FilesAnswer>> {
  return requestAnswer({
    client,
    name: "files",
    search: {
      names: names.join(","),
      version,
      from,
      examples: examples ? undefined : "false",
      // An update keeps the files whose texts need Ariakit Plus, and `add`
      // leaves out their components.
      partial: names.includes("ui/*") ? "true" : undefined,
    },
    schema: filesAnswerSchema,
    signal,
  });
}
