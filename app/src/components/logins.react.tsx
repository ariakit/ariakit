/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useState } from "react";
import {
  AccountSection,
  LoadError,
  StatusNotice,
} from "#app/components/account-parts.react.tsx";
import { ActionButton } from "#app/components/action-button.react.tsx";
import { getClientNameOnSystem } from "#app/lib/cli.ts";
import type { Login } from "#app/lib/logins.ts";
import type { Notice } from "#app/lib/plus-client.react.ts";
import { useAnswer } from "#app/lib/plus-client.react.ts";

const LOGINS_URL = "/api/plus/logins";

interface LoginsAnswer {
  logins: Login[];
}

function isLoginsAnswer(value: unknown): value is LoginsAnswer {
  if (!value || typeof value !== "object") return false;
  return "logins" in value && Array.isArray(value.logins);
}

/** Signs out a program, and returns whether that worked for sure. */
async function endLogin(id: string) {
  try {
    const response = await fetch(LOGINS_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "end", id }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

const dayFormat = new Intl.DateTimeFormat("en", { dateStyle: "long" });
const timeFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "long",
  timeStyle: "short",
});

/** The name of a machine with a time, because two can have the same system. */
function getLoginName({ system, createdAt }: Login) {
  const time = timeFormat.format(createdAt);
  return `${getClientNameOnSystem(system)} (signed in on ${time})`;
}

/**
 * The machines where a program such as `ariakit` uses this account. Most people
 * have none, so the section shows only to the others.
 */
export function Logins() {
  const { state, reload, retry } = useAnswer(LOGINS_URL, isLoginsAnswer);
  const [notice, setNotice] = useState<Notice | null>(null);

  const signOut = async (login: Login) => {
    // So that a screen reader also reads the same result again.
    setNotice(null);
    if (!(await endLogin(login.id))) {
      return "We do not know if this worked. Reload the page to check.";
    }
    await reload();
    setNotice({ text: `${getLoginName(login)} is signed out.` });
    return null;
  };

  if (state.type === "loading") return null;
  const logins = state.type === "ready" ? state.data.logins : [];
  // The result stays after the last machine is gone.
  if (state.type === "ready" && !logins.length && !notice) return null;
  return (
    <AccountSection title="Ariakit on your machines">
      <StatusNotice notice={notice} />
      {state.type === "error" && (
        <LoadError onRetry={retry}>We could not load your machines.</LoadError>
      )}
      {logins.length > 0 && (
        <>
          <p>
            These machines use your account. “Sign out on all devices” signs
            them out too.
          </p>
          <ul className="grid w-full gap-6">
            {logins.map((login) => (
              <LoginRow
                key={login.id}
                login={login}
                onSignOut={() => signOut(login)}
              />
            ))}
          </ul>
        </>
      )}
    </AccountSection>
  );
}

interface LoginRowProps {
  login: Login;
  onSignOut: () => Promise<string | null>;
}

function LoginRow({ login, onSignOut }: LoginRowProps) {
  return (
    <li className="grid gap-2">
      <div>
        <strong>{getClientNameOnSystem(login.system)}</strong>
        <p>Signed in on {timeFormat.format(login.createdAt)}</p>
        <p>Last used on {dayFormat.format(login.lastUsedAt)}</p>
      </div>
      <ActionButton action={onSignOut}>
        Sign out<span className="sr-only"> {getLoginName(login)}</span>
      </ActionButton>
    </li>
  );
}
