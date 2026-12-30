import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { setTimeout } from "node:timers/promises";
import { getContext } from "./context.ts";
import type { Machine } from "./machine.ts";

/** The first standard begins with `initialize`, and the second one does not. */
export type Standard = "2025-11-25" | "2026-07-28";

export interface ToolAnswer {
  isError?: boolean;
  content: { type: string; text: string }[];
}

interface Message {
  jsonrpc: "2.0";
  id?: number;
  result?: unknown;
  error?: { code: number; message: string };
}

const clientInfo = { name: "ariakit-e2e", version: "1.0.0" };

/**
 * Starts the MCP server of a machine as an editor does, and talks to it with
 * raw messages, so that no library hides a wrong one.
 */
export async function startMcp(machine: Machine, standard: Standard) {
  const { command } = getContext();
  // An editor starts the server in any folder.
  const child = spawn(command, ["mcp"], { cwd: "/", env: machine.env });
  const waiting = new Map<number, (message: Message) => void>();
  const wrongLines: string[] = [];
  const exit = once(child, "close");
  // A write to a server that ended fails, and `exit` says why.
  child.stdin.on("error", () => {});
  let output = "";
  let errors = "";
  child.stdout.on("data", (data) => (output += data));
  child.stderr.on("data", (data) => (errors += data));
  createInterface({ input: child.stdout }).on("line", (line) => {
    try {
      const message: Message = JSON.parse(line);
      if (message.jsonrpc !== "2.0") throw new Error("Wrong message");
      if (message.id != null) waiting.get(message.id)?.(message);
    } catch {
      wrongLines.push(line);
    }
  });

  const send = (message: object) =>
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);

  /** Editors stop to wait after about a minute, and so does this. */
  const waitFor = async <T>(name: string, promise: Promise<T>) => {
    const limit = setTimeout(60_000, undefined, { ref: false });
    const end = limit.then(() => {
      const lines = [...wrongLines, errors].join("\n");
      throw new Error(`The MCP server did not finish ${name}\n${lines}`);
    });
    return Promise.race([promise, end]);
  };

  let lastId = 0;
  const request = async (method: string, params: object) => {
    const id = ++lastId;
    const { promise, resolve } = Promise.withResolvers<Message>();
    waiting.set(id, resolve);
    const meta = standard === "2026-07-28" && {
      _meta: {
        "io.modelcontextprotocol/protocolVersion": standard,
        "io.modelcontextprotocol/clientCapabilities": {},
        "io.modelcontextprotocol/clientInfo": clientInfo,
      },
    };
    send({ id, method, params: { ...params, ...meta } });
    const end = exit.then(() => {
      throw new Error(`The MCP server ended\n${errors}`);
    });
    const answer = Promise.race([promise, end]);
    const { result, error } = await waitFor(method, answer);
    if (error) throw new Error(`${method}: ${error.message}`);
    return result;
  };

  if (standard === "2025-11-25") {
    try {
      await request("initialize", {
        protocolVersion: standard,
        capabilities: {},
        clientInfo,
      });
    } catch (error) {
      // The test gets nothing that could stop the server.
      child.kill();
      throw error;
    }
    send({ method: "notifications/initialized" });
  }

  return {
    async listTools() {
      const result = await request("tools/list", {});
      // The test checks the names, so a wrong shape fails there.
      return (result as { tools: { name: string }[] }).tools;
    },
    /** Calls a tool and returns its text, with the mark of an error. */
    async callTool(name: string, args: object) {
      const result = await request("tools/call", { name, arguments: args });
      // As above, a wrong shape fails in the next lines.
      const { content, isError = false } = result as ToolAnswer;
      if (content.some(({ type }) => type !== "text")) {
        throw new Error("An answer has more than text");
      }
      const text = content.map(({ text }) => text).join("\n");
      machine.checkOutput(output + errors);
      return { text, isError };
    },
    /**
     * Closes the input, which ends the server, and checks all of its output.
     */
    async close() {
      child.stdin.end();
      const [code] = await waitFor("its work", exit);
      machine.checkOutput(output + errors);
      return { code, wrongLines };
    },
    [Symbol.dispose]() {
      child.kill();
    },
  };
}
