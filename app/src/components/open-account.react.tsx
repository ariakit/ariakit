/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { AuthAction } from "#app/components/auth-form.react.tsx";
import {
  ACCOUNT_PATH,
  authClient,
  openAccount,
  SIGN_IN_PATH,
} from "#app/lib/auth-client.react.ts";

// The fallback of the page renders on the server, which has no address.
function getUserId() {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("user");
}

/**
 * Opens the site as the account in the `user` parameter, for one hour. The
 * dashboard at admin.ariakit.com links here, and the server allows it only for
 * the support role.
 */
export function OpenAccount() {
  const { data, error, isPending } = authClient.useSession();
  const userId = getUserId();

  if (isPending) {
    return <p role="status">Loading…</p>;
  }
  if (error) {
    return <p role="alert">We could not load your account. Reload the page.</p>;
  }
  if (!data) {
    return (
      <p>
        <Link href={SIGN_IN_PATH}>Sign in</Link> with your own account, then
        open the link from the dashboard again.
      </p>
    );
  }
  if (data.session.impersonatedBy) {
    return (
      <p>
        You already see the site as another person. Choose Stop on{" "}
        <Link href={ACCOUNT_PATH}>the account page</Link> first.
      </p>
    );
  }
  if (!userId) {
    return <p>This link names no account. Copy it from the dashboard again.</p>;
  }
  return (
    <div className="grid justify-items-start gap-4">
      <p>
        You are signed in as <strong>{data.user.email}</strong>. This opens the
        site as the account from the dashboard, for one hour. What you change
        there changes the account of that person.
      </p>
      <AuthAction
        action={() => authClient.admin.impersonateUser({ userId })}
        onSuccess={openAccount}
      >
        Open the site as this person
      </AuthAction>
    </div>
  );
}
