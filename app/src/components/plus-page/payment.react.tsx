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
import { Callout } from "@ariakit/ui/components/callout.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Skeleton,
  SkeletonBox,
} from "@ariakit/ui/components/skeleton.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { cx } from "clava";
import { useEffect, useRef, useState } from "react";
import { StripePayment } from "#app/components/stripe-payment.react.tsx";
import type { License } from "#app/lib/license.ts";
import { getOwn } from "#app/lib/object.ts";
import type { Offer } from "#app/lib/offer.ts";
import { CHECKOUT_RETURN_PATH } from "#app/lib/paths.ts";
import { completeCheckout, fetchInTime } from "#app/lib/plus-client.react.ts";
import { FormError } from "./fields.react.tsx";
import { useFlow } from "./flow.react.tsx";

const LICENSE_URL = "https://ariakit.com/plus/license";

const errorText: Record<string, string> = {
  processing:
    "Your payment is on its way. The license shows in your account when your bank confirms it.",
  replaced:
    "You started this checkout on another page. Pay there, or try again here.",
  unavailable: "Ariakit Plus is not on sale here yet.",
  form: "We could not load the payment form. Turn off content blockers for this page, or check your connection.",
};

/** The place of Stripe's form, with its parts, so that little moves. */
function PaymentSkeleton() {
  return (
    <Skeleton
      role="status"
      aria-label="Preparing the payment"
      className="grid content-start gap-5"
    >
      <SkeletonBox $rounded="lg" className="h-11" />
      <SkeletonBox $rounded="lg" className="h-4 w-36" />
      <Frame
        $border
        $edgeWeight={10}
        $rounded="lg"
        $p={4}
        className="grid grid-cols-2 gap-x-3 gap-y-4"
      >
        <SkeletonBox className="col-span-2 h-4 w-16" />
        <SkeletonBox className="col-span-2 h-11" />
        <SkeletonBox className="h-11" />
        <SkeletonBox className="h-11" />
        <SkeletonBox className="col-span-2 h-11" />
      </Frame>
      <SkeletonBox $rounded="lg" className="mt-6 h-10" />
    </Skeleton>
  );
}

interface Session {
  sessionId: string;
  clientSecret: string;
  publishableKey: string;
  offer: Offer;
}

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== "object") return false;
  return "clientSecret" in value && "publishableKey" in value;
}

interface SessionFormProps {
  license: License;
  userId: string;
  onError: (error: string) => void;
}

/** Starts the payment of a license, and gives it to Stripe's form. */
function SessionForm({ license, userId, onError }: SessionFormProps) {
  const { page, setOffer, finish, reload, refresh } = useFlow();
  const { code } = page.params;
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [ready, setReady] = useState(false);

  // Stripe tells that its form is ready a moment before it shows the fields.
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => setReady(true), 350);
    return () => clearTimeout(timer);
  }, [loaded]);

  useEffect(() => {
    const controller = new AbortController();
    const start = async () => {
      const response = await fetchInTime("/api/plus/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ license, code, userId }),
        signal: controller.signal,
      });
      const body: unknown = await response.json().catch(() => null);
      if (response.ok && isSession(body)) {
        setSession(body);
        setOffer(body.offer);
        return;
      }
      const error =
        body && typeof body === "object" && "error" in body
          ? String(body.error)
          : "stripe";
      // Another tab changed the account or bought the license. The server knows
      // which page is the right one now.
      if (["owned", "account", "signedOut"].includes(error)) {
        refresh();
        return;
      }
      onError(error);
    };
    start().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      console.error(error);
      onError("network");
    });
    return () => controller.abort();
  }, [license, code, userId, setOffer, refresh, onError]);

  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);

  const onComplete = async () => {
    if (!session) return;
    const checkout = await completeCheckout(session.sessionId);
    if (left.current) {
      // The buyer went on, such as to the sign-in with another account, and
      // stays there. The account of this payment gets the license in any case.
      void reload();
      return;
    }
    if (checkout) {
      finish(checkout);
      return;
    }
    // The buyer paid, and this page could not tell for what. The return page
    // tries again, and says so when it does not work there either.
    const search = new URLSearchParams({ session_id: session.sessionId });
    window.location.replace(`${CHECKOUT_RETURN_PATH}?${search}`);
  };

  return (
    <div className="relative min-h-110">
      {/* It fades out over the form, so the box is never empty. */}
      <div
        inert={ready}
        className={cx(
          "pointer-events-none absolute inset-0 z-1 transition-opacity duration-200",
          ready && "invisible opacity-0 transition-[opacity,visibility]",
        )}
      >
        <PaymentSkeleton />
      </div>
      {session && (
        <div className={cx(!ready && "opacity-0")}>
          <StripePayment
            clientSecret={session.clientSecret}
            publishableKey={session.publishableKey}
            onComplete={onComplete}
            onReady={() => setLoaded(true)}
            onError={() => onError("form")}
          />
        </div>
      )}
    </div>
  );
}

/**
 * The payment form of the site, with the states around it. Stripe's form shows
 * the total and what it is made of, so the page does not repeat them.
 */
export function StripeForm() {
  const { license, offers, user, problem } = useFlow();
  // Each try starts another session.
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  if (!license) return null;
  if (!user) return null;
  return (
    <div className="grid gap-4">
      {problem === "open" && !attempt && !error && (
        <FormError>The payment did not finish. You can try again.</FormError>
      )}
      {!!offers[license]?.credit && (
        <Callout className="text-sm">
          <p>Your Personal license ends when your team starts.</p>
        </Callout>
      )}
      {error ? (
        <div className="grid justify-items-start gap-4">
          <FormError>
            {getOwn(errorText, error) ?? "We could not start the payment."}
          </FormError>
          <Button
            $lightnessPush
            onClick={() => {
              setError(null);
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </div>
      ) : (
        <SessionForm
          // Another license or account starts another session.
          key={`${license}:${user.id}:${attempt}`}
          license={license}
          userId={user.id}
          onError={setError}
        />
      )}
      <Text $size="xs" $ink={50} render={<p />} className="text-pretty">
        By paying, you agree to the{" "}
        <Link href={LICENSE_URL}>Ariakit Plus License</Link>.
      </Text>
    </div>
  );
}
