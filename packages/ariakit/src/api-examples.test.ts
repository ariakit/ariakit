import { expect, test } from "vitest";
import type { z } from "zod";
import type { ApiExample } from "./api-examples.ts";
import {
  apiExamples,
  errorExamples,
  guideExample,
  plusWithoutComponents,
} from "./api-examples.ts";
import {
  CLIENT_HEADER,
  deviceCodeAnswerSchema,
  deviceTokenAnswerSchema,
  deviceTokenErrorSchema,
  docsAnswerSchema,
  errorAnswerSchema,
  filesAnswerSchema,
  guideAnswerSchema,
  listAnswerSchema,
  namesAnswerSchema,
  serverCodes,
  sessionAnswerSchema,
} from "./protocol.ts";
import type { ServerCode } from "./protocol.ts";
import { startServer } from "./test-utils/server.ts";
import type { TestServer } from "./test-utils/server.ts";

async function send(server: TestServer, { request }: ApiExample<unknown>) {
  const { method, path, body, signedIn } = request;
  const response = await fetch(new URL(path, server.url), {
    method,
    headers: {
      [CLIENT_HEADER]: "cli",
      ...(body ? { "content-type": "application/json" } : {}),
      ...(signedIn ? { authorization: `Bearer ${server.addLogin()}` } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    answer: text
      ? JSON.parse(text.replaceAll(server.url, "https://next.ariakit.com"))
      : null,
  };
}

const schemas: Record<
  Exclude<keyof typeof apiExamples, "endSession">,
  z.ZodType
> = {
  deviceCode: deviceCodeAnswerSchema,
  deviceTokenWaiting: deviceTokenErrorSchema,
  deviceToken: deviceTokenAnswerSchema,
  list: listAnswerSchema,
  docs: docsAnswerSchema,
  files: filesAnswerSchema,
  session: sessionAnswerSchema,
  names: namesAnswerSchema,
};

test("each example answer passes its schema and loses nothing", () => {
  for (const [name, schema] of Object.entries(schemas)) {
    // `Object.entries` returns the keys as strings.
    const { answer } = apiExamples[name as keyof typeof schemas];
    expect(schema.parse(answer), name).toEqual(answer);
  }
  const guide = guideExample.answer;
  expect(guideAnswerSchema.parse(guide)).toEqual(guide);
  for (const [code, { answer, status }] of Object.entries(errorExamples)) {
    expect(errorAnswerSchema.parse(answer), code).toEqual(answer);
    expect(answer.code).toBe(code);
    expect(status, code).toBe(serverCodes[answer.code]);
  }
  const { answer, status } = plusWithoutComponents;
  expect(errorAnswerSchema.parse(answer)).toEqual(answer);
  expect(status).toBe(serverCodes.PLUS);
});

test("an error with an unknown code keeps its message", () => {
  const message = "Something new is wrong.";
  const answer = { code: "NEW_CODE", message };
  expect(errorAnswerSchema.parse(answer)).toEqual({ code: "SERVER", message });
});

test("the test server gives each example answer", async () => {
  await using server = await startServer();
  const { deviceCode, deviceTokenWaiting, deviceToken, ...others } =
    apiExamples;
  const expectAnswer = async (example: ApiExample<unknown>) => {
    const { status, answer } = example;
    expect(await send(server, example)).toEqual({ status, answer });
  };
  await expectAnswer(deviceCode);
  await expectAnswer(deviceTokenWaiting);
  // The next check would come too early.
  server.interval = 0;
  server.signIn = "allowed";
  await expectAnswer(deviceToken);
  for (const example of Object.values(others)) {
    await expectAnswer(example);
  }
  const forced: ServerCode[] = ["UPGRADE", "LIMIT", "SERVER"];
  for (const example of Object.values(errorExamples)) {
    const { code } = example.answer;
    server.error = forced.includes(code) ? code : null;
    await expectAnswer(example);
  }
  server.error = null;
  await expectAnswer(plusWithoutComponents);
  server.plus = true;
  await expectAnswer(guideExample);
});
