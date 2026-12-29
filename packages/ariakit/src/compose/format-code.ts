// Formats the code that the composer wrote itself, such as a merged style
// recipe. It is our own format, for a project without a formatter.
import * as babel from "prettier/plugins/babel";
import * as estree from "prettier/plugins/estree";
import { format } from "prettier/standalone";

/** Returns the text without a line break at its end. */
export async function formatCode(code: string) {
  if (!code) return code;
  const text = await format(code, {
    parser: "babel-ts",
    // The types of this plugin do not fit the ones of the plugins.
    plugins: [babel, estree],
  });
  return text.trimEnd();
}
