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
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { InputError } from "@ariakit/ui/components/input.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import {
  SlotFrame,
  SlotFrameContent,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { navigate } from "astro:transitions/client";
import {
  ArrowUpRight,
  Check,
  LockKeyhole,
  LogOut,
  MonitorX,
  ReceiptText,
  Trash2,
} from "lucide-react";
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
import { goToBox, useFlow } from "./flow.react.tsx";
import { AccountIcon, PersonAvatar } from "./parts.react.tsx";
import { Confirm } from "./section.react.tsx";
import { Box, Card, Knot, span } from "./shell.react.tsx";
import { SignInPanel, useSignInEstimate } from "./sign-in.react.tsx";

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

interface ActionRowProps {
  icon: ReactNode;
  children: ReactNode;
  /** The id of a form that opens a page of another site. */
  form?: string;
  danger?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

/** An action of the settings. */
function ActionRow({
  icon,
  children,
  form,
  danger,
  autoFocus,
  disabled,
  onClick,
}: ActionRowProps) {
  const text = danger ? "danger" : undefined;
  return (
    <NavLink
      render={
        <button
          type={form ? "submit" : "button"}
          form={form}
          autoFocus={autoFocus}
          aria-disabled={disabled || undefined}
        />
      }
      onClick={disabled ? undefined : onClick}
      className="w-full"
    >
      <NavSlot render={<Text $text={text} />}>{icon}</NavSlot>
      <NavLinkLabel>
        <Text $text={text}>{children}</Text>
      </NavLinkLabel>
      {form && (
        <NavSlot>
          <ArrowUpRight />
        </NavSlot>
      )}
    </NavLink>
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
          goToBox("team");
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
  const billingId = useId();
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
    <div className="grid grid-cols-1 gap-4">
      <SlotFrame $p="none">
        <SlotFrameSlot $kind="box" $rowSpan={2}>
          <PersonAvatar email={user.email} />
        </SlotFrameSlot>
        <SlotFrameContent>
          <SlotFrameText $weight="medium" $truncate>
            {user.email}
          </SlotFrameText>
          <SlotFrameText $size="sm" $ink={70} $truncate>
            {getMethodsText(methods)}
          </SlotFrameText>
        </SlotFrameContent>
      </SlotFrame>
      <Text
        $size="sm"
        $text="success"
        role="status"
        render={<p />}
        className="flex items-center gap-2 empty:hidden"
      >
        {notice && (
          <>
            <Check aria-hidden className="size-[1.25em] flex-none" />
            {notice}
          </>
        )}
      </Text>
      <FormError>{error}</FormError>
      {/* Stripe has the page with the invoices, and the client router cannot
          follow a form to another site. */}
      <form
        id={billingId}
        method="post"
        action="/api/plus/billing"
        target="_blank"
        data-astro-reload=""
        hidden
      />
      <Nav
        aria-label="Account"
        list={false}
        $p="none"
        // The icons start at the edge of the content. Each line has the same
        // room above and below it, also below the account.
        className="-mx-2 -mb-2 flex flex-col gap-2 text-sm"
      >
        <Line />
        <NavList>
          <ActionRow
            icon={<LockKeyhole />}
            autoFocus={returned}
            onClick={onPassword}
          >
            {methods.password ? "Change your password" : "Add a password"}
          </ActionRow>
          {billing && (
            <ActionRow icon={<ReceiptText />} form={billingId}>
              Invoices and billing
            </ActionRow>
          )}
        </NavList>
        <Line />
        <NavList>
          <ActionRow
            icon={<LogOut />}
            disabled={pending}
            onClick={() => leave(false)}
          >
            Sign out
          </ActionRow>
          <ActionRow
            icon={<MonitorX />}
            disabled={pending}
            onClick={() => leave(true)}
          >
            Sign out on all devices
          </ActionRow>
        </NavList>
        <Line />
        <NavList>
          <ActionRow icon={<Trash2 />} danger onClick={() => setDeleting(true)}>
            Delete account…
          </ActionRow>
        </NavList>
      </Nav>
      <DeleteAccount open={deleting} onClose={() => setDeleting(false)} />
    </div>
  );
}

/** A line between two groups of rows, as wide as the content around them. */
function Line() {
  return (
    <Separator $line="solid" $edgeWeight="normal" $my={0} className="mx-2" />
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
      <Heading $level={3}>
        {account.methods.password ? "Change your password" : "Add a password"}
      </Heading>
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

/** The account of the person, in the home. */
export function SettingsCard() {
  const { user } = useFlow();
  // A dialog about one account must not stay open for the next one.
  return <AccountSettings key={user?.id} />;
}

function AccountSettings() {
  const [changing, setChanging] = useState(false);
  const [returned, setReturned] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const close = (text: string | null) => {
    setChanging(false);
    setReturned(true);
    setNotice(text);
    goToBox("settings");
  };
  return (
    <Card step="settings" label="Account" small={!changing}>
      {changing ? (
        <PasswordPanel
          onBack={() => close(null)}
          onSave={() => close("Your new password works from now on.")}
        />
      ) : (
        <Settings
          notice={notice}
          returned={returned}
          onPassword={() => {
            setChanging(true);
            goToBox("settings");
          }}
        />
      )}
    </Card>
  );
}

/** The sign-in on its own, and the end of an account. */
export function SignInBox() {
  const { deleted } = useFlow();
  const estimate = useSignInEstimate();
  return (
    <Box
      step="settings"
      label="Account"
      contentId={deleted ? "deleted" : "sign-in"}
      width={span(22)}
      estimate={estimate}
      padded
      current={!deleted}
      knot={
        <Knot
          label="Account"
          current={!deleted}
          id={deleted ? "deleted" : "account"}
        >
          {deleted ? <Check /> : <AccountIcon />}
        </Knot>
      }
    >
      {deleted ? <Deleted /> : <SignInPanel />}
    </Box>
  );
}

function Deleted() {
  return (
    <Heading
      $level={3}
      tabIndex={-1}
      // The dialog that had the focus is gone.
      ref={(element) => element?.focus({ preventScroll: true })}
      className="py-2 text-center outline-none"
    >
      Your account is deleted
    </Heading>
  );
}
