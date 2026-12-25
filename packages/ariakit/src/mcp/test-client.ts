import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";

/** The old standard, with a handshake, and the new one, without. */
export const standards = ["2025-11-25", "2026-07-28"] as const;

export type Standard = (typeof standards)[number];

interface Message {
  id?: number | string;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
}

export interface TestClientOptions {
  standard: Standard;
  /** What the person does with the window. Without it, there is no window. */
  onWindow?: (request: Record<string, unknown>) => Promise<string> | string;
}

export interface ToolAnswer {
  text: string;
  isError: boolean;
}

/** An editor that writes and reads raw JSON lines, without the library. */
export class TestClient {
  /** All lines that the server wrote. */
  readonly lines: string[] = [];
  readonly #input: Writable;
  readonly #options: TestClientOptions;
  readonly #waiting = new Map<number | string, (message: Message) => void>();
  #lastId = 0;

  constructor(input: Writable, output: Readable, options: TestClientOptions) {
    this.#input = input;
    this.#options = options;
    createInterface({ input: output }).on("line", (line) => {
      this.lines.push(line);
      void this.#receive(JSON.parse(line));
    });
  }

  get #capabilities() {
    return this.#options.onWindow ? { elicitation: { url: {} } } : {};
  }

  async #receive(message: Message) {
    const { id, method, params } = message;
    if (id === undefined) return;
    if (method === undefined) return this.#waiting.get(id)?.(message);
    const action = await this.#options.onWindow?.(params ?? {});
    this.#send({ id, result: { action } });
  }

  #send(message: object) {
    this.#input.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  }

  async request(method: string, params: Record<string, unknown> = {}) {
    const id = ++this.#lastId;
    const answer = new Promise<Message>((resolve) => {
      this.#waiting.set(id, resolve);
    });
    const isModern = this.#options.standard === "2026-07-28";
    const _meta = {
      "io.modelcontextprotocol/protocolVersion": this.#options.standard,
      "io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
      "io.modelcontextprotocol/clientCapabilities": this.#capabilities,
    };
    this.#send({
      id,
      method,
      params: { ...params, ...(isModern && { _meta }) },
    });
    const { result, error } = await answer;
    if (!result) throw new Error(error?.message);
    return result;
  }

  /** Stops the last call, as when a person presses Escape. */
  stopCall() {
    const params = { requestId: this.#lastId };
    this.#send({ method: "notifications/cancelled", params });
  }

  /**
   * The first message of an editor. Returns what the server says about itself.
   */
  async open() {
    if (this.#options.standard === "2026-07-28") {
      return this.request("server/discover");
    }
    const result = await this.request("initialize", {
      protocolVersion: this.#options.standard,
      capabilities: this.#capabilities,
      clientInfo: { name: "test", version: "1.0.0" },
    });
    this.#send({ method: "notifications/initialized" });
    return result;
  }

  async callTool(
    name: string,
    input: Record<string, unknown> = {},
  ): Promise<ToolAnswer> {
    const params = { name, arguments: input };
    let result = await this.request("tools/call", params);
    if (result.resultType === "input_required") {
      const inputResponses: Record<string, unknown> = {};
      const requests = Object.entries(result.inputRequests ?? {});
      for (const [key, request] of requests) {
        const action = await this.#options.onWindow?.(request.params);
        inputResponses[key] = { action };
      }
      result = await this.request("tools/call", { ...params, inputResponses });
    }
    const content = result.content;
    if (!Array.isArray(content) || content.length !== 1) {
      throw new Error(`Expected one text: ${JSON.stringify(result)}`);
    }
    return { text: content[0].text, isError: result.isError === true };
  }
}
