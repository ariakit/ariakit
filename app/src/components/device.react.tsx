/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import type { Client } from "ariakit/protocol";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  LoadError,
  SignedIn,
  StatusNotice,
} from "#app/components/account-parts.react.tsx";
import { useAction } from "#app/components/action-button.react.tsx";
import {
  AuthField,
  AuthForm,
  AuthSubmit,
} from "#app/components/auth-form.react.tsx";
import {
  ACCOUNT_PATH,
  authClient,
  getAuthErrorText,
} from "#app/lib/auth-client.react.ts";
import { getCliCommand } from "#app/lib/cli.ts";
import { DEVICE_PATH } from "#app/lib/paths.ts";
import { useAnswer } from "#app/lib/plus-client.react.ts";
import type { ProgramPlace } from "#app/lib/program-sign-in.ts";
import { getClientName, getProgramName } from "#app/lib/program.ts";

// The sign-in library adds this parameter to the link of the program.
const CODE_PARAM = "user_code";

const LOGIN_COMMAND = getCliCommand("login");

function getDevicePath(code: string) {
  if (!code) return DEVICE_PATH;
  return `${DEVICE_PATH}?${new URLSearchParams({ [CODE_PARAM]: code })}`;
}

// The client of the code on the page. The line under the title is an island of
// its own, so both share this.
let shownClient: Client | undefined;
const listeners = new Set<() => void>();

function showClient(client?: Client) {
  shownClient = client;
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Says who asks, as soon as the page knows it. */
export function DeviceDescription() {
  const client = useSyncExternalStore(
    subscribe,
    () => shownClient,
    () => undefined,
  );
  const name = getClientName(client);
  return <>{client ? `The ${name}` : name} asks to use your account.</>;
}

/**
 * Lets a person allow the sign-in of a program, such as `ariakit login`. The
 * program shows a code, and its link has the same one.
 */
export function Device() {
  const [code] = useState(() => {
    const search = new URLSearchParams(globalThis.location?.search);
    // As the program shows it. A person can type it in another way.
    const text = search.get(CODE_PARAM) ?? "";
    return text.replace(/[^a-z0-9]/gi, "").toUpperCase();
  });
  return (
    <SignedIn next={getDevicePath(code)}>
      {({ id, email }) => {
        if (!code) return <DeviceCodeForm />;
        // The first account that reads a code owns it, so each account reads it
        // on its own.
        return <DeviceRequest key={id} code={code} email={email} />;
      }}
    </SignedIn>
  );
}

/** For a person who opens the page without the code in the link. */
function DeviceCodeForm() {
  const form = ak.useFormStore({ defaultValues: { code: "" } });

  ak.useFormSubmit(form, ({ values }) => {
    window.location.assign(getDevicePath(values.code));
  });

  return (
    <AuthForm store={form}>
      <AuthField
        name={form.names.code}
        label="Code"
        description="The 8 letters and digits that your terminal or agent shows."
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="font-mono"
      />
      <AuthSubmit>Continue</AuthSubmit>
    </AuthForm>
  );
}

interface DeviceData {
  /** `pending`, or the answer of the person. */
  status: string;
  /** Only for the owner of the code: the JSON of a `ProgramPlace`. */
  scope?: string;
}

function isDeviceData(value: unknown): value is DeviceData {
  if (!value || typeof value !== "object") return false;
  if (!("status" in value) || typeof value.status !== "string") return false;
  return !("scope" in value) || typeof value.scope === "string";
}

interface DeviceRequestProps {
  code: string;
  email: string;
}

/** The question of a program, and what became of it. */
function DeviceRequest({ code, email }: DeviceRequestProps) {
  const url = `/api/auth/device?${new URLSearchParams({ [CODE_PARAM]: code })}`;
  const { state, reload, retry } = useAnswer(url, isDeviceData);
  // The program can delete its code as soon as the person answers, so the page
  // does not read it again after that.
  const [sentAnswer, setSentAnswer] = useState<DeviceAnswer | null>(null);

  if (state.type === "loading") return <p role="status">Loading…</p>;
  if (state.type === "error") {
    const { status } = state;
    if (status === 400) return <DeviceResult result="gone" />;
    return (
      <LoadError onRetry={retry}>
        {status === 429
          ? getAuthErrorText({ status })
          : "We could not load this sign-in."}
      </LoadError>
    );
  }
  const { status, scope } = state.data;
  const givenAnswer = isDeviceAnswer(status) ? status : null;
  if (scope == null) {
    return <DeviceResult result={givenAnswer ? "answered" : "taken"} />;
  }
  const answer = sentAnswer ?? givenAnswer;
  return (
    <div className="grid gap-6">
      <DeviceDetails code={code} email={email} place={JSON.parse(scope)} />
      {answer ? (
        <DeviceResult result={answer} />
      ) : (
        <DeviceQuestion
          code={code}
          onAnswer={setSentAnswer}
          onChange={reload}
        />
      )}
      {answer !== "approved" && (
        <p className="text-sm">
          Is this the wrong account? Do not allow it, sign out on{" "}
          <Link href={ACCOUNT_PATH}>your account page</Link>, and start again.
        </p>
      )}
    </div>
  );
}

interface DeviceDetailsProps extends DeviceRequestProps {
  place: ProgramPlace;
}

const countryNames = new Intl.DisplayNames("en", { type: "region" });

/** What the person compares with the program before the answer. */
function DeviceDetails({ code, email, place }: DeviceDetailsProps) {
  const { client, system, country } = place;
  // Before the paint, because the line can take two rows on a phone.
  useLayoutEffect(() => {
    showClient(client);
    return () => showClient();
  }, [client]);
  const labelProps = { $ink: 60, render: <dt /> } as const;
  return (
    <Frame $layer $border $rounded="xl" $p={5} className="grid gap-5">
      <p className="grid justify-items-center gap-1 text-center">
        <Text $size={0.875} $ink={60}>
          {/* The client does not tell which one: an agent can run the CLI, and
              a terminal can run the MCP server. After one of them started a
              sign-in, the other one shows the same code. */}
          Your terminal or agent must show this code
        </Text>
        <strong className="font-mono text-3xl tracking-widest">{code}</strong>
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
        <Text {...labelProps}>App</Text>
        <dd>{getProgramName(system, client)}</dd>
        {country && (
          <>
            <Text {...labelProps}>Country</Text>
            <dd>{countryNames.of(country)}</dd>
          </>
        )}
        <Text {...labelProps}>Your account</Text>
        <dd className="min-w-0 wrap-anywhere">{email}</dd>
      </dl>
    </Frame>
  );
}

type DeviceAnswer = "approved" | "denied";

function isDeviceAnswer(status: string): status is DeviceAnswer {
  return status === "approved" || status === "denied";
}

interface DeviceQuestionProps {
  code: string;
  onAnswer: (answer: DeviceAnswer) => void;
  /** Reads the code again, when it is not as this page shows it. */
  onChange: () => Promise<void>;
}

function DeviceQuestion({ code, onAnswer, onChange }: DeviceQuestionProps) {
  const send = async (answer: DeviceAnswer) => {
    const path = answer === "approved" ? "/device/approve" : "/device/deny";
    const { error } = await authClient.$fetch(path, {
      method: "POST",
      body: { userCode: code },
    });
    if (!error) {
      onAnswer(answer);
      return null;
    }
    if (error.status === 401) {
      return "You are signed out, so this did not work. Reload the page to sign in again.";
    }
    // Such as after an answer in another tab, or too late.
    if (error.status === 400 || error.status === 403) {
      await onChange();
      // Shows only when the code still waits for an answer.
      return "This did not work. Try again.";
    }
    return getAuthErrorText(
      error,
      "We do not know if this worked. Reload the page to check.",
    );
  };

  // One request for both buttons. With two, the program could get one answer
  // while the page shows the other.
  const nextAnswer = useRef<DeviceAnswer>("denied");
  const { pending, error, run } = useAction(() => send(nextAnswer.current));
  const getButtonProps = (answer: DeviceAnswer) => ({
    $kind: "bevel" as const,
    disabled: pending,
    accessibleWhenDisabled: true,
    onClick: () => {
      nextAnswer.current = answer;
      return run();
    },
  });

  return (
    <>
      <p>
        <strong>Only allow this if you started it yourself just now.</strong>
      </p>
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-2">
          <Button $layer="brand" {...getButtonProps("approved")}>
            Allow
          </Button>
          <Button {...getButtonProps("denied")}>Do not allow</Button>
        </div>
        <p role="alert" className="text-sm empty:hidden">
          {error}
        </p>
      </div>
    </>
  );
}

const resultNotices = {
  approved: {
    text: "You allowed it. Go back to your terminal or agent. You can close this page.",
  },
  denied: { text: "You did not allow it. You can close this page." },
  // A used code is deleted, so the server cannot tell it from a mistake.
  gone: {
    text: "This code does not work. It was used, it is too old, or it has a mistake.",
  },
  taken: { text: "This code is open in another account." },
  answered: {
    text: "This code was answered in another account. Go back to your terminal or agent.",
  },
};

interface DeviceResultProps {
  result: keyof typeof resultNotices;
}

/** It takes the focus, because the button that had it can be gone. */
function DeviceResult({ result }: DeviceResultProps) {
  return (
    <div className="grid gap-4">
      <StatusNotice notice={resultNotices[result]} />
      {result === "gone" && (
        <p>
          If your terminal or agent still waits, look at the code there and{" "}
          <Link href={DEVICE_PATH}>type it again</Link>. If not, run{" "}
          <Code>{LOGIN_COMMAND}</Code> to get a new code.
        </p>
      )}
      {/* Until then, the program goes on with the same code. */}
      {result === "taken" && (
        <p>
          Open the link again with that account and choose “Do not allow”. Then
          run <Code>{LOGIN_COMMAND}</Code> to get a new code.
        </p>
      )}
    </div>
  );
}
