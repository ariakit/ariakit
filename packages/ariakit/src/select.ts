// The questions in the terminal.
import { select, updateSettings } from "@clack/prompts";

// Without it, Ctrl+D closes the input, and the question never ends.
updateSettings({ aliases: { "\x04": "cancel" } });

export { select };
