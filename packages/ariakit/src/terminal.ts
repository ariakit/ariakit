/**
 * Agents set these in the commands that they run. Some of them use a real
 * terminal, and would wait there until somebody stops them. A variable that an
 * editor also sets for a person, such as `REPL_ID`, is not here.
 */
const agentVariables = [
  "AI_AGENT",
  "AMP_CURRENT_THREAD_ID",
  "ANTIGRAVITY_AGENT",
  "AUGMENT_AGENT",
  "CLAUDECODE",
  "CODEX_CI",
  "CODEX_SANDBOX",
  "CODEX_THREAD_ID",
  "COPILOT_AGENT_SESSION_ID",
  "COPILOT_CLI",
  "CURSOR_AGENT",
  "GEMINI_CLI",
  "OPENCODE",
  "PI_CODING_AGENT",
  "QWEN_CODE",
];

/**
 * Without the characters that control a terminal, such as the ones that hide a
 * text or change the title of the window. Only lines and tabs stay.
 */
export function removeControls(text: string) {
  return text.replace(/(?![\n\t])\p{Cc}/gu, "");
}

export type JsonReplacer = (key: string, value: unknown) => unknown;

/**
 * One line of JSON that cannot control a terminal. `JSON.stringify` escapes
 * only the control characters below U+0020.
 */
export function formatJson(value: unknown, replacer?: JsonReplacer) {
  return JSON.stringify(value, replacer).replace(
    /[\u007f-\u009f]/g,
    (character) => `\\u00${character.charCodeAt(0).toString(16)}`,
  );
}

/** Whether a person is there, who can read a question and wait. */
export function hasPerson() {
  if (!process.stdin.isTTY) return false;
  if (!process.stdout.isTTY) return false;
  if (process.env.CI) return false;
  return !agentVariables.some((name) => process.env[name]);
}
