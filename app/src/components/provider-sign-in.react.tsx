/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { AuthAction } from "#app/components/auth-form.react.tsx";
import { Icon } from "#app/icons/icon.react.tsx";
import {
  ACCOUNT_PATH,
  authClient,
  getAuthPath,
  getNextPath,
  SIGN_IN_PATH,
} from "#app/lib/auth-client.react.ts";

const providers = [
  { id: "github", name: "GitHub" },
  { id: "google", name: "Google" },
] as const;

/**
 * The buttons that sign a person in with another account. The first use also
 * creates the account here, so the sign-up page has the same buttons.
 */
export function ProviderSignIn() {
  return (
    <>
      <div className="grid gap-3">
        {providers.map(({ id, name }) => (
          <AuthAction
            key={id}
            className="w-full justify-center"
            action={() =>
              // This opens the page of the provider.
              authClient.signIn.social({
                provider: id,
                callbackURL: getNextPath() ?? ACCOUNT_PATH,
                errorCallbackURL: getAuthPath(SIGN_IN_PATH),
              })
            }
          >
            <ButtonSlot>
              <Icon name={id} />
            </ButtonSlot>
            Continue with {name}
          </AuthAction>
        ))}
      </div>
      <p className="text-center text-sm">or</p>
    </>
  );
}
