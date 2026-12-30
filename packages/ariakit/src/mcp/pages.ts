/**
 * The most bytes of one answer. Some editors cut a longer one, or save it to a
 * file that the agent does not read.
 */
export const MAX_ANSWER_BYTES = 20_000;

export function getByteLength(text: string) {
  return Buffer.byteLength(text);
}

/** Cuts a line that is too long for one part, but never inside a character. */
function splitLine(line: string, maxBytes: number) {
  const parts: string[] = [];
  let part = "";
  let bytes = 0;
  for (const character of line) {
    const length = getByteLength(character);
    if (part && bytes + length > maxBytes) {
      parts.push(part);
      part = "";
      bytes = 0;
    }
    part += character;
    bytes += length;
  }
  return [...parts, part];
}

/**
 * Cuts a text into parts of at most `maxBytes`. Each part ends at the end of a
 * line, unless one line alone is too long. All parts together are the text.
 */
export function splitText(text: string, maxBytes: number) {
  const parts: string[] = [];
  let part = "";
  let bytes = 0;
  // Keeps the end of each line, so that no byte is lost.
  for (const line of text.split(/(?<=\n)/)) {
    const pieces =
      getByteLength(line) > maxBytes ? splitLine(line, maxBytes) : [line];
    for (const piece of pieces) {
      const length = getByteLength(piece);
      if (part && bytes + length > maxBytes) {
        parts.push(part);
        part = "";
        bytes = 0;
      }
      part += piece;
      bytes += length;
    }
  }
  return [...parts, part];
}
