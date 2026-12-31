/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { authClient } from "#app/lib/auth-client.react.ts";
import { getAuthErrorText } from "#app/lib/auth-errors.ts";
import { getCliCommand, getClientName } from "#app/lib/cli.ts";
import { givesPlus } from "#app/lib/membership.ts";
import { DEVICE_PATH } from "#app/lib/paths.ts";
import { UNKNOWN_ERROR_TEXT } from "#app/lib/plus-client.react.ts";
import type { DeviceAnswer, DeviceState } from "#app/lib/plus-page.ts";
import { Door } from "./door.react.tsx";
import { CodeInput, FormError } from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import type { TitleProps } from "./parts.react.tsx";
import { Box, PageButton, Title, useIsReady } from "./parts.react.tsx";

const CODE_LENGTH = 8;

const LOGIN_COMMAND = getCliCommand("login");

type DeviceQuestion = Extract<DeviceState, { type: "question" }>;

interface MessageProps extends Pick<TitleProps, "takesFocus"> {
  title: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
}

/** What the page says, in the middle of it. */
export function Message({ title, detail, children, takesFocus }: MessageProps) {
  return (
    <div className="mx-auto grid w-full max-w-[44rem] grid-cols-1 gap-10">
      <Title center lead={detail} takesFocus={takesFocus}>
        {title}
      </Title>
      {children}
    </div>
  );
}

/** The code as the largest thing, because the person has to compare it. */
function CodeText({ code }: { code: string }) {
  const middle = code.length / 2;
  return (
    <p className="flex justify-center gap-[0.5em] px-8 py-16 font-mono text-[clamp(2rem,7vw,4.5rem)] leading-none font-medium tracking-[0.08em] max-sm:px-5 max-sm:py-10">
      {/* A screen reader reads each sign, and not a word. */}
      <span className="sr-only">{code.split("").join(" ")}</span>
      <span aria-hidden>{code.slice(0, middle)}</span>
      {/* The space after the last sign would move the code to the side. */}
      <span aria-hidden className="-me-[0.08em]">
        {code.slice(middle)}
      </span>
    </p>
  );
}

interface CodeQuestionProps {
  device: DeviceQuestion;
  onAnswer: (answer: DeviceAnswer) => void;
}

function CodeQuestion({ device, onAnswer }: CodeQuestionProps) {
  const { user, refresh } = useFlow();
  const { client, code, system, country } = device;
  const isReady = useIsReady();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // One request for both buttons. With two, the program could get one answer
  // while the page shows the other.
  const send = async (answer: DeviceAnswer) => {
    setPending(true);
    setError(null);
    const path = answer === "approved" ? "/device/approve" : "/device/deny";
    const { error } = await authClient.$fetch(path, {
      method: "POST",
      body: { userCode: code },
    });
    setPending(false);
    if (!error) {
      onAnswer(answer);
      return;
    }
    // Such as after an answer in another tab, after a sign-out, or too late.
    if ([400, 401, 403].includes(error.status)) {
      setError("This did not work. Try again.");
      refresh();
      return;
    }
    setError(getAuthErrorText(error, UNKNOWN_ERROR_TEXT));
  };

  const place = [system, country].filter(Boolean).join(", ");
  return (
    <Message
      title={`Allow the ${getClientName(client)}?`}
      detail="Your terminal or agent must show this code."
    >
      <Box active inert={!isReady}>
        <CodeText code={code} />
        <div className="grid gap-4 px-8 py-6 shadow-[0_-1px_0_var(--ak-edge)] max-sm:px-5">
          <FormError>{error}</FormError>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
            <div className="grid min-w-0">
              {place && <span>{place}</span>}
              <Text $ink={70} className="wrap-anywhere">
                Signs in as {user?.email}
              </Text>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                $size="lg"
                $lightnessPush
                disabled={pending}
                accessibleWhenDisabled
                onClick={() => send("denied")}
              >
                Do not allow
              </Button>
              <Button
                $size="lg"
                $layer="brand"
                disabled={pending}
                accessibleWhenDisabled
                onClick={() => send("approved")}
              >
                Allow
              </Button>
            </div>
          </div>
        </div>
      </Box>
    </Message>
  );
}

/** For a person who opens the page without the code in the link. */
function CodeForm() {
  const isReady = useIsReady();
  const [code, setCode] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <Message
      title="Enter the code"
      detail="The 8 letters and digits that your terminal or agent shows."
    >
      <Box active inert={!isReady}>
        {/* The code goes into the address, as in the link of the program. */}
        <form
          ref={formRef}
          action={DEVICE_PATH}
          className="mx-auto w-full max-w-lg px-8 py-16 max-sm:px-4 max-sm:py-10"
        >
          <CodeInput
            letters
            name="user_code"
            length={CODE_LENGTH}
            value={code}
            onChange={(value) => {
              setCode(value);
              if (value.length < CODE_LENGTH) return;
              // The field has the last letter only after this render.
              requestAnimationFrame(() => formRef.current?.requestSubmit());
            }}
          />
        </form>
      </Box>
    </Message>
  );
}

interface NextProps {
  children: ReactNode;
}

/** The way to go on after a message. */
function Next({ children }: NextProps) {
  return <div className="flex justify-center">{children}</div>;
}

function LoginCommand() {
  return (
    <>
      run <Code className="whitespace-nowrap">{LOGIN_COMMAND}</Code> to get a
      new one
    </>
  );
}

interface AnswerProps {
  device: DeviceQuestion;
  answer: DeviceAnswer;
  takesFocus: boolean;
}

/** What became of the question. */
function Answer({ device, answer, takesFocus }: AnswerProps) {
  const { memberships, getLicenseHref } = useFlow();
  const { client, system } = device;
  if (answer === "denied") {
    return (
      <Message
        title="You did not allow it"
        detail="You can close this page."
        takesFocus={takesFocus}
      />
    );
  }
  const name = system
    ? `${getClientName(client)} on ${system}`
    : getClientName(client);
  // Only the MCP server needs a license.
  const licensed = client !== "mcp" || memberships.some(givesPlus);
  if (licensed) {
    return (
      <Message
        title="Go back to your terminal or agent"
        detail={`The ${name} has your account now. You can close this page.`}
        takesFocus={takesFocus}
      />
    );
  }
  return (
    <Message
      title="One more thing"
      detail={`The ${name} has your account now. It also needs Ariakit Plus.`}
      takesFocus={takesFocus}
    >
      <Next>
        <PageButton href={getLicenseHref(null)} arrow $layer="brand" $size="lg">
          {/*
           * A payment waits for a bank, or the owner of a team has no seat.
           */}
          {memberships.length ? "Go to your account" : "Choose a license"}
        </PageButton>
      </Next>
    </Message>
  );
}

/** The code of the CLI or of the MCP server, and what became of it. */
export function Device() {
  const { user, page, refresh } = useFlow();
  const { device } = page;
  const code = device?.type === "question" ? device.code : null;
  // The program can delete its code as soon as the person answers, so the page
  // keeps the answer and does not read it again.
  const [sent, setSent] = useState<{ code: string; answer: DeviceAnswer }>();
  const answer = sent && sent.code === code ? sent.answer : null;

  if (!user || !device) {
    return (
      <Door
        title="Allow a sign-in"
        lead="Sign in first. Then you can allow your terminal or agent."
      />
    );
  }
  if (device.type === "form") return <CodeForm />;
  if (device.type === "question") {
    const given = answer ?? device.answer;
    if (given) {
      return (
        // Only a person who saw the question needs the focus here.
        <Answer device={device} answer={given} takesFocus={!!answer} />
      );
    }
    return (
      <CodeQuestion
        key={device.code}
        device={device}
        onAnswer={(answer) => setSent({ code: device.code, answer })}
      />
    );
  }
  if (device.type === "error") {
    return (
      <Message title={device.text}>
        <Next>
          <Button $lightnessPush onClick={refresh}>
            Try again
          </Button>
        </Next>
      </Message>
    );
  }
  if (device.type === "gone") {
    return (
      <Message
        title="This code does not work"
        // A used code is deleted, so nobody can tell it from a mistake.
        detail={
          <>
            It was used, it is too old, or it has a mistake. Enter it again, or{" "}
            <LoginCommand />.
          </>
        }
      >
        <Next>
          <PageButton href={DEVICE_PATH}>Enter another code</PageButton>
        </Next>
      </Message>
    );
  }
  if (device.type === "answered") {
    return (
      <Message
        title="Another account answered this code"
        detail="Go back to your terminal or agent."
      />
    );
  }
  return (
    <Message
      title="This code is open in another account"
      // Until then, the program goes on with the same code.
      detail={
        <>
          Open the link with that account, choose “Do not allow”, and then{" "}
          <LoginCommand />.
        </>
      }
    />
  );
}
