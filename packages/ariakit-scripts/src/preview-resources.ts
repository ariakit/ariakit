import { isRecord } from "./ci.ts";

export interface PreviewResources {
  /** The ID of the database that previews can use. */
  database: string;
  /** The name of the bucket that previews can use, if there is one. */
  bucket?: string;
}

/**
 * Throws when the build of a preview uses another database or bucket. A preview
 * runs code that nobody has reviewed yet, so it must never reach the ones of
 * production. The config is the `worker.config.json` of the build.
 */
export function assertPreviewResources(
  config: unknown,
  { database, bucket }: PreviewResources,
) {
  if (!isRecord(config) || !isRecord(config.env)) {
    throw new Error("The config of the build has no bindings");
  }
  const problems: string[] = [];
  for (const [key, binding] of Object.entries(config.env)) {
    if (!isRecord(binding)) {
      problems.push(`${key} is not a binding`);
      continue;
    }
    if (binding.type === "d1" && binding.id !== database) {
      problems.push(`${key} is not the database of the previews`);
    }
    // Without a name, Cloudflare can choose the bucket.
    if (binding.type === "r2" && (!bucket || binding.name !== bucket)) {
      problems.push(`${key} is not the bucket of the previews`);
    }
  }
  if (!problems.length) return;
  throw new Error(`This build cannot be a preview: ${problems.join(", ")}`);
}
