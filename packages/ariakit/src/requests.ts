import type { z } from "zod";
import { request } from "./api.ts";
import { readConfig } from "./config.ts";
import type {
  Answer,
  Client,
  FilesAnswer,
  GetDocs,
  GetList,
  Name,
  Result,
} from "./protocol.ts";
import {
  docsAnswerSchema,
  filesAnswerSchema,
  listAnswerSchema,
} from "./protocol.ts";
import { signIn } from "./sign-in.ts";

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
}: RequestAnswerParams<T>): Promise<Result<T>> {
  // The login can end between the check and the request. The second check then
  // starts a new sign-in.
  for (let i = 0; i < 2; i++) {
    const login = await signIn(client);
    if (!login.ok) return login;
    const config = project == null ? undefined : readConfig(project);
    if (config?.ok === false) return config;
    const version = config?.value?.version;
    const path = getPath(name, { version, ...search });
    const { token } = login.value;
    const answer = await request({ client, path, token }, schema);
    if (answer.ok) return { ...answer, notice: answer.value.notice };
    if (answer.code !== "SIGN_IN") return answer;
  }
  const message = "The server refused a login that it just gave.";
  return { ok: false, code: "SERVER", message };
}

export async function getList({
  client,
  group,
  project,
}: Parameters<GetList>[0]): ReturnType<GetList> {
  const search = { group };
  const schema = listAnswerSchema;
  return requestAnswer({ client, name: "list", search, project, schema });
}

export async function getDocs({
  client,
  name,
  project,
}: Parameters<GetDocs>[0]): ReturnType<GetDocs> {
  const search = { name };
  const schema = docsAnswerSchema;
  return requestAnswer({ client, name: "docs", search, project, schema });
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
}

export async function getFiles({
  client,
  names,
  version,
  from,
  examples = true,
}: GetFilesParams): Promise<Result<FilesAnswer>> {
  return requestAnswer({
    client,
    name: "files",
    search: {
      names: names.join(","),
      version,
      from,
      examples: examples ? undefined : "false",
    },
    schema: filesAnswerSchema,
  });
}
