/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { Check, SquareTerminal, X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { McpIcon } from "#app/icons/mcp.react.tsx";
import { authClient } from "#app/lib/auth-client.react.ts";
import { getAuthErrorText } from "#app/lib/auth-errors.ts";
import { getCliCommand, getClientName } from "#app/lib/cli.ts";
import { givesPlus } from "#app/lib/membership.ts";
import { DEVICE_PATH } from "#app/lib/paths.ts";
import { UNKNOWN_ERROR_TEXT } from "#app/lib/plus-client.react.ts";
import type { DeviceAnswer, DeviceState } from "#app/lib/plus-page.ts";
import { CodeInput, FormError } from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { AccountIcon, PageLink } from "./parts.react.tsx";
import type { BoxEstimate } from "./shell.react.tsx";
import { Box, Knot, span, Thread } from "./shell.react.tsx";
import { SignInPanel, useSignInEstimate } from "./sign-in.react.tsx";

const CODE_LENGTH = 8;

const LOGIN_COMMAND = getCliCommand("login");

type DeviceQuestion = Extract<DeviceState, { type: "question" }>;

interface MessageProps {
  title: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
  /** It took the place of what had the focus. */
  takesFocus?: boolean;
}

function Message({ title, detail, children, takesFocus }: MessageProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!takesFocus) return;
    ref.current?.focus({ preventScroll: true });
  }, [takesFocus]);
  return (
    <div className="grid grid-cols-1 gap-6 pt-2 text-center">
      <div className="grid gap-2">
        <Heading
          ref={ref}
          tabIndex={-1}
          className="text-2xl tracking-tight text-balance outline-none"
        >
          {title}
        </Heading>
        {detail && (
          <Text $ink={70} render={<p />} className="text-pretty">
            {detail}
          </Text>
        )}
      </div>
      {children}
    </div>
  );
}

/** The code, in two halves that a person can compare at a glance. */
function CodeText({ code }: { code: string }) {
  const middle = code.length / 2;
  return (
    <p className="flex justify-center gap-[0.6em] font-mono text-4xl font-semibold tracking-[0.12em] max-sm:text-3xl">
      {/* A screen reader reads each sign, and not a word. */}
      <span className="sr-only">{code.split("").join(" ")}</span>
      <span aria-hidden>{code.slice(0, middle)}</span>
      <span aria-hidden className="-me-[0.12em]">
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
      detail="Your terminal or agent must show this code"
    >
      <CodeText code={code} />
      <Text $size="sm" $ink={70} render={<p />} className="wrap-anywhere">
        {place && (
          <>
            {place}
            <br />
          </>
        )}
        It gets access as {user?.email}.
      </Text>
      <div className="grid gap-4">
        <Text $weight="medium" render={<p />} className="text-balance">
          Only allow it if you started it yourself just now.
        </Text>
        <FormError>{error}</FormError>
        <div className="grid gap-2 *:justify-center sm:grid-cols-2">
          <Button
            $lightnessPush
            disabled={pending}
            accessibleWhenDisabled
            onClick={() => send("denied")}
          >
            Do not allow
          </Button>
          <Button
            $layer="brand"
            disabled={pending}
            accessibleWhenDisabled
            onClick={() => send("approved")}
          >
            Allow
          </Button>
        </div>
        {/* The first account that opens a code owns it. */}
        <Text $size="sm" $ink={60} render={<p />} className="text-balance">
          Is this the wrong account? Do not allow it, sign in with the other
          one, and start again.
        </Text>
      </div>
    </Message>
  );
}

/** For a person who opens the page without the code in the link. */
function CodeForm() {
  const [code, setCode] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <Message
      title="Enter the code"
      detail="The 8 letters and digits that your terminal or agent shows"
    >
      {/* The code goes into the address, as in the link of the program. */}
      <form ref={formRef} action={DEVICE_PATH}>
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
    </Message>
  );
}

function NewCodeButton() {
  return (
    <Button
      $lightnessPush
      className="justify-self-center"
      render={<PageLink href={DEVICE_PATH} />}
    >
      <ButtonLabel>Enter another code</ButtonLabel>
    </Button>
  );
}

function LoginCommand() {
  return (
    <>
      run <Code>{LOGIN_COMMAND}</Code> to get a new one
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
      <Button
        $layer="brand"
        className="justify-self-center"
        render={<PageLink href={getLicenseHref(null)} />}
      >
        {/* A payment waits for a bank, or the owner of a team has no seat. */}
        {memberships.length ? "Go to your account" : "Choose a license"}
      </Button>
    </Message>
  );
}

interface DeviceContent {
  /** Changes with the content of the box. */
  id: string;
  label: string;
  icon: ReactNode;
  current?: boolean;
  estimate?: BoxEstimate;
  node: ReactNode;
}

// The heights for the page that the server sends.
const estimates = {
  form: { heights: [13, 13] },
  question: { heights: [27, 22] },
  answer: { heights: [9, 9] },
  problem: { heights: [14, 14] },
} as const satisfies Record<string, BoxEstimate>;

/** The code of the CLI or of the MCP server, and what became of it. */
function DeviceBox() {
  const { user, page, refresh } = useFlow();
  const { device } = page;
  const code = device?.type === "question" ? device.code : null;
  // The program can delete its code as soon as the person answers, so the page
  // keeps the answer and does not read it again.
  const [sent, setSent] = useState<{ code: string; answer: DeviceAnswer }>();
  const answer = sent && sent.code === code ? sent.answer : null;

  const getContent = (): DeviceContent => {
    if (!user || !device) {
      return { id: "closed", label: "Access", icon: <McpIcon />, node: null };
    }
    if (device.type === "form") {
      return {
        id: "form",
        label: "Access",
        icon: <SquareTerminal />,
        current: true,
        estimate: estimates.form,
        node: <CodeForm />,
      };
    }
    if (device.type === "question") {
      const { client } = device;
      const given = answer ?? device.answer;
      if (given) {
        const approved = given === "approved";
        return {
          id: given,
          label: approved ? "Allowed" : "Not allowed",
          icon: approved ? <Check /> : <X />,
          current: approved,
          estimate: estimates.answer,
          node: (
            // Only a person who saw the question needs the focus here.
            <Answer device={device} answer={given} takesFocus={!!answer} />
          ),
        };
      }
      return {
        id: "question",
        label: client === "mcp" ? "MCP server" : "CLI",
        icon: client === "mcp" ? <McpIcon /> : <SquareTerminal />,
        current: true,
        estimate: estimates.question,
        node: <CodeQuestion device={device} onAnswer={onAnswer} />,
      };
    }
    const problem = { label: "No access", icon: <X /> };
    if (device.type === "error") {
      return {
        ...problem,
        id: "error",
        estimate: estimates.problem,
        node: (
          <Message title={device.text}>
            <Button
              $lightnessPush
              className="justify-self-center"
              onClick={refresh}
            >
              Try again
            </Button>
          </Message>
        ),
      };
    }
    if (device.type === "gone") {
      return {
        ...problem,
        id: "gone",
        estimate: estimates.problem,
        node: (
          <Message
            title="This code does not work"
            // A used code is deleted, so nobody can tell it from a mistake.
            detail={
              <>
                It was used, it is too old, or it has a mistake. Enter it again,
                or <LoginCommand />.
              </>
            }
          >
            <NewCodeButton />
          </Message>
        ),
      };
    }
    if (device.type === "answered") {
      return {
        ...problem,
        id: "answered",
        estimate: estimates.problem,
        node: (
          <Message
            title="Another account answered this code"
            detail="Go back to your terminal or agent."
          />
        ),
      };
    }
    return {
      ...problem,
      id: "taken",
      estimate: estimates.problem,
      node: (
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
      ),
    };
  };

  const onAnswer = (answer: DeviceAnswer) => {
    if (!code) return;
    setSent({ code, answer });
  };

  const { id, label, icon, current, estimate, node } = getContent();
  const isSquare = id !== "approved";
  return (
    <Box
      step="device"
      label="Sign-in of a program"
      closed={!user}
      current={current}
      later={!user}
      contentId={id}
      width={span(22)}
      estimate={estimate}
      padded
      knot={
        <Knot
          label={label}
          inset={isSquare ? "sm" : undefined}
          current={current}
          later={!user}
          id={id}
        >
          {icon}
        </Knot>
      }
    >
      {node}
    </Box>
  );
}

/** The sign-in, when it is needed, and the code of the program. */
export function DevicePath() {
  const { user } = useFlow();
  const estimate = useSignInEstimate();
  return (
    <>
      {!user && (
        <>
          <Box
            step="account"
            label="Account"
            contentId="sign-in"
            width={span(22)}
            estimate={estimate}
            padded
            current
            knot={
              <Knot label="Account" current>
                <AccountIcon />
              </Knot>
            }
          >
            <SignInPanel />
          </Box>
          <Thread done={false} />
        </>
      )}
      <DeviceBox />
    </>
  );
}
