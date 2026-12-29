import { getFailure, getUnreadable, send } from "./api.ts";
import { joinModels, modelSchema } from "./compose/model.ts";
import type { Model } from "./compose/model.ts";
import { getModelHash, readSavedModel, saveModel } from "./model-cache.ts";
import type { Client, Manifest, ModelPart, Result } from "./protocol.ts";
import { requestWithLogin } from "./sign-in.ts";

export interface GetModelParams {
  client: Client;
  /** The one of an answer. Its `models` have what the person can have. */
  manifest: Pick<Manifest, "version" | "models">;
  /** When it aborts, the promise rejects with its reason. */
  signal?: AbortSignal;
}

interface GetPartParams extends Omit<GetModelParams, "manifest"> {
  version: string;
  part: ModelPart;
  hash: string;
}

/** Loads one part from the server, and keeps its text for the next time. */
async function loadPart({
  client,
  version,
  part,
  hash,
  signal,
}: GetPartParams): Promise<Result<unknown>> {
  const path = `/api/cli/v1/model?${new URLSearchParams({ version, part })}`;
  return requestWithLogin({ client, signal }, async (token) => {
    const result = await send({ client, path, token, signal });
    if (!result.ok) return result;
    const response = result.value;
    if (response.status !== 200) return getFailure(response);
    if (getModelHash(response.text) !== hash) return getUnreadable(response);
    saveModel(hash, response.text);
    return { ok: true, value: response.body };
  });
}

async function getPart(params: GetPartParams): Promise<Result<Model>> {
  params.signal?.throwIfAborted();
  const saved = readSavedModel(params.hash);
  const result: Result<unknown> =
    saved == null
      ? await loadPart(params)
      : { ok: true, value: JSON.parse(saved) };
  if (!result.ok) return result;
  const model = modelSchema.safeParse(result.value);
  if (model.success) return { ok: true, value: model.data };
  const message = `Cannot read the components of the version ${params.version}.`;
  return { ok: false, code: "SERVER", message };
}

/** What the program composes our components from. */
export async function getModel({
  client,
  manifest: { version, models },
  signal,
}: GetModelParams): Promise<Result<Model>> {
  const get = (part: ModelPart, hash: string) =>
    getPart({ client, version, part, hash, signal });
  const [free, plus] = await Promise.all([
    get("free", models.free),
    models.plus == null ? undefined : get("plus", models.plus),
  ]);
  if (!free.ok || !plus) return free;
  if (!plus.ok) return plus;
  return { ok: true, value: joinModels(free.value, plus.value) };
}
