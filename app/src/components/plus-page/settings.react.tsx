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
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { InputError } from "@ariakit/ui/components/input.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { IconArrowUpRight, IconCheck, IconLogout } from "@tabler/icons-react";
import { navigate } from "astro:transitions/client";
import type { ReactNode } from "react";
import { useCallback, useEffect, useId, useState } from "react";
import { BotCheck } from "#app/components/bot-check.react.tsx";
import {
  deleteAccount,
  savePassword,
  sendPasswordCode,
} from "#app/lib/auth-client.react.ts";
import type { AuthError } from "#app/lib/auth-errors.ts";
import {
  ACCOUNT_CHANGED,
  getAuthErrorText,
  isPasswordError,
} from "#app/lib/auth-errors.ts";
import type { SignInMethods } from "#app/lib/membership.ts";
import { UNKNOWN_ERROR_TEXT } from "#app/lib/plus-client.react.ts";
import {
  CODE_LENGTH,
  CodeInput,
  Field,
  FormError,
  ResendButton,
  SentTo,
  useErrorFocus,
  useResendSeconds,
} from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { findPart, focusPart, showPart } from "./focus.ts";
import { PersonAvatar, useFirstFocus } from "./parts.react.tsx";
import { Confirm, MenuAction, Part, RowMenu } from "./section.react.tsx";

const listFormat = new Intl.ListFormat("en-US");

const providerNames = { github: "GitHub", google: "Google" };

function getMethodsText({ providers, password }: SignInMethods) {
  const names: string[] = providers.map((id) => providerNames[id]);
  if (password) {
    names.push("password");
  }
  // Everybody can use a code, so it is only news without another way.
  if (!names.length) return "Emailed code sign-in";
  return `${listFormat.format(names)} sign-in`;
}

interface FactProps {
  title: string;
  /** What is true now. */
  detail: string;
  /** The button that changes it. */
  children: ReactNode;
}

function Fact({ title, detail, children }: FactProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 shadow-[0_-1px_0_var(--ak-edge)]">
      <div className="grid min-w-0">
        <span className="font-medium">{title}</span>
        <Text $size="sm" $ink={70}>
          {detail}
        </Text>
      </div>
      {children}
    </div>
  );
}

interface DeleteAccountProps {
  open: boolean;
  onClose: () => void;
}

function DeleteAccount({ open, onClose }: DeleteAccountProps) {
  const { user, account, memberships, getMembershipHref, onDelete, refresh } =
    useFlow();
  const [password, setPassword] = useState("");
  if (!user) return null;
  const hasPassword = account.methods.password;
  const team = memberships.find(({ owner }) => owner);
  if (team) {
    return (
      <Confirm
        open={open}
        onClose={onClose}
        title={`You own ${team.name}`}
        description="Make another person its owner first. Then you can delete your account."
        confirm="Go to the team"
        onConfirm={async () => {
          await navigate(getMembershipHref(team.id));
          // The dialog gives the focus back when it closes.
          setTimeout(() => {
            const part = findPart("team");
            if (!part) return;
            focusPart(part);
            showPart(part);
          }, 200);
          return null;
        }}
      />
    );
  }
  return (
    <Confirm
      open={open}
      onClose={onClose}
      title="Delete your account?"
      description={
        memberships.length
          ? "You lose Ariakit Plus with it. You cannot undo this."
          : "You cannot undo this."
      }
      confirm="Delete account"
      danger
      onConfirm={async () => {
        const values = hasPassword ? { password } : {};
        const { error } = await deleteAccount({ userId: user.id, ...values });
        if (error?.code === ACCOUNT_CHANGED) {
          // The page then shows the account that is signed in now.
          refresh();
          return null;
        }
        if (error) return getAuthErrorText(error, UNKNOWN_ERROR_TEXT);
        onDelete();
        return null;
      }}
    >
      {hasPassword && (
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
        />
      )}
    </Confirm>
  );
}

interface SettingsProps {
  /** The result of the last change. */
  notice: string | null;
  /** The person comes back from the panel for the password. */
  returned: boolean;
  onPassword: () => void;
}

function Settings({ notice, returned, onPassword }: SettingsProps) {
  const { user, account, problem, signOut } = useFlow();
  const [deleting, setDeleting] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(
    problem === "billing"
      ? "We could not open the page with your invoices. Try again later."
      : null,
  );
  const passwordRef = useFirstFocus<HTMLButtonElement>({ enabled: returned });
  if (!user) return null;
  const { methods, billing } = account;
  const leave = async (everywhere: boolean) => {
    if (pending) return;
    setPending(true);
    setError(null);
    setError(await signOut(everywhere));
    setPending(false);
  };
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex min-w-0 items-center gap-3">
        <PersonAvatar email={user.email} $size={9} />
        <div className="grid min-w-0 flex-1">
          <span className="truncate font-medium">{user.email}</span>
          <Text $size="sm" $ink={70}>
            {getMethodsText(methods)}
          </Text>
        </div>
      </div>
      <SlotFrame
        $p="none"
        $size="sm"
        $text="success"
        role="status"
        className="empty:hidden"
      >
        {notice && (
          <>
            <SlotFrameSlot aria-hidden>
              <IconCheck />
            </SlotFrameSlot>
            <SlotFrameText>{notice}</SlotFrameText>
          </>
        )}
      </SlotFrame>
      <FormError>{error}</FormError>
      <div className="grid grid-cols-1">
        <Fact title="Password" detail={methods.password ? "Set" : "Not set"}>
          <Button
            ref={passwordRef}
            $size="sm"
            $lightnessPush
            onClick={onPassword}
          >
            {methods.password ? (
              <>
                Change<span className="sr-only"> your password</span>
              </>
            ) : (
              <>
                Add<span className="sr-only"> a password</span>
              </>
            )}
          </Button>
        </Fact>
        {billing && (
          <Fact title="Invoices" detail="Also your billing details">
            {/* Stripe has the page with the invoices, and the client router
                cannot follow a form to another site. */}
            <form
              method="post"
              action="/api/plus/billing"
              target="_blank"
              data-astro-reload=""
            >
              <Button type="submit" $size="sm" $lightnessPush>
                <ButtonLabel>
                  Open
                  <span className="sr-only"> your invoices in a new tab</span>
                </ButtonLabel>
                <ButtonSlot>
                  <IconArrowUpRight aria-hidden />
                </ButtonSlot>
              </Button>
            </form>
          </Fact>
        )}
        <div className="flex gap-2 pt-4 shadow-[0_-1px_0_var(--ak-edge)]">
          <Button
            $lightnessPush
            disabled={pending}
            accessibleWhenDisabled
            onClick={() => leave(false)}
            className="flex-1 justify-center"
          >
            <ButtonSlot>
              <IconLogout aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Sign out</ButtonLabel>
          </Button>
          <RowMenu large label="More actions">
            <MenuAction onClick={() => leave(true)}>
              Sign out on all devices
            </MenuAction>
            <MenuAction danger onClick={() => setDeleting(true)}>
              Delete account…
            </MenuAction>
          </RowMenu>
        </div>
      </div>
      <DeleteAccount open={deleting} onClose={() => setDeleting(false)} />
    </div>
  );
}

const SEND_ERROR_TEXT =
  "We do not know if the email was sent. If it does not arrive, send another one.";

// The code works once, so it is used up when only the answer is lost.
const SAVE_ERROR_TEXT =
  "We do not know if your password is saved. Try again, or try to sign in with it.";

interface PasswordPanelProps {
  onBack: () => void;
  onSave: () => void;
}

interface PasswordError {
  field: "code" | "password" | "form";
  text: string;
}

/** A new password, with a code from an email. The old one is not needed. */
function PasswordPanel({ onBack, onSave }: PasswordPanelProps) {
  const { user, account, onPasswordSave } = useFlow();
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<PasswordError | null>(null);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(true);
  const [sentAt, setSentAt] = useState<number | null>(null);
  const seconds = useResendSeconds(sentAt, sentAt ?? 0);
  const errorId = useId();
  const formRef = useErrorFocus(error);
  const email = user?.email ?? "";

  const onSent = useCallback(({ error }: { error: AuthError | null }) => {
    setSending(false);
    if (error) {
      const text = getAuthErrorText(error, SEND_ERROR_TEXT);
      setError({ field: "form", text });
      return;
    }
    setSentAt(Date.now());
  }, []);

  // The panel is much higher than what it replaces, and its field takes the
  // focus without a scroll.
  useEffect(() => {
    const part = findPart("settings");
    if (!part) return;
    // The part can be higher than its content.
    showPart(part, { end: formRef.current });
  }, [formRef]);

  // The person asked for this with the button that opened the panel.
  useEffect(() => {
    let closed = false;
    void sendPasswordCode(email).then((answer) => {
      if (closed) return;
      onSent(answer);
    });
    return () => {
      closed = true;
    };
  }, [email, onSent]);

  return (
    <form
      ref={formRef}
      method="post"
      noValidate
      className="grid gap-5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        if (code.length < CODE_LENGTH) {
          const text = "Enter the 6 digits from the email.";
          setError({ field: "code", text });
          return;
        }
        setSaving(true);
        setError(null);
        const { error } = await savePassword({ email, code, password });
        if (!error) {
          onPasswordSave();
          onSave();
          return;
        }
        setSaving(false);
        const field = isPasswordError(error)
          ? "password"
          : error.code === "INVALID_OTP"
            ? "code"
            : "form";
        setError({ field, text: getAuthErrorText(error, SAVE_ERROR_TEXT) });
        if (field === "code") {
          setCode("");
        }
      }}
    >
      <h3 className="font-medium">
        {account.methods.password ? "Change your password" : "Add a password"}
      </h3>
      <SentTo
        email={email}
        label={sending ? "We are sending a 6-digit code to" : undefined}
      />
      <FormError>{error?.field === "form" && error.text}</FormError>
      <div className="grid gap-2">
        <CodeInput
          value={code}
          invalid={error?.field === "code"}
          describedBy={error?.field === "code" ? errorId : undefined}
          onChange={(value) => {
            setCode(value);
            setError(null);
          }}
        />
        {error?.field === "code" && (
          <InputError id={errorId}>{error.text}</InputError>
        )}
      </div>
      <Field
        label="New password"
        type="password"
        autoComplete="new-password"
        description="At least 8 characters. Your other devices are signed out."
        error={error?.field === "password" ? error.text : null}
        value={password}
        onChange={(event) => {
          setPassword(event.currentTarget.value);
          setError(null);
        }}
      />
      <Button
        type="submit"
        $layer="brand"
        disabled={saving}
        accessibleWhenDisabled
        className="w-full justify-center"
      >
        Save the password
      </Button>
      <BotCheck />
      <div className="flex justify-between gap-4">
        <ResendButton
          seconds={seconds}
          disabled={sending}
          onClick={async () => {
            setSending(true);
            setError(null);
            onSent(await sendPasswordCode(email));
          }}
        />
        <Button type="button" $size="sm" onClick={onBack}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** The account of the person. */
export function SettingsPart() {
  const [changing, setChanging] = useState(false);
  const [returned, setReturned] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const close = (text: string | null) => {
    setChanging(false);
    setReturned(true);
    setNotice(text);
  };
  return (
    <Part name="settings" title="Account" className="flex-1">
      {changing ? (
        <PasswordPanel
          onBack={() => close(null)}
          onSave={() => close("Your new password works from now on.")}
        />
      ) : (
        <Settings
          notice={notice}
          returned={returned}
          onPassword={() => setChanging(true)}
        />
      )}
    </Part>
  );
}
