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
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  RadioCard,
  RadioCardCheck,
  RadioCardContent,
  RadioCardDescription,
  RadioCardGrid,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import {
  CheckoutForm,
  CheckoutFormProvider,
  useCheckoutForm,
} from "@stripe/react-stripe-js/checkout";
import type { Appearance } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { subscribeAppTheme } from "#app/lib/app-theme.ts";
import { authClient } from "#app/lib/auth-client.react.ts";
import type { License } from "#app/lib/license.ts";
import { isLicense, TEAM_SIZE } from "#app/lib/license.ts";
import { formatAmount } from "#app/lib/money.ts";
import { getOwn } from "#app/lib/object.ts";
import type { Offer } from "#app/lib/offer.ts";
import {
  ACCOUNT_PATH,
  SIGN_IN_PATH,
  SIGN_UP_PATH,
  withNext,
} from "#app/lib/paths.ts";

const LICENSE_URL = "https://ariakit.com/plus/license";

const licenseText: Record<License, { label: string; description: string }> = {
  personal: { label: "Personal", description: "For you alone." },
  team: { label: "Team", description: `For up to ${TEAM_SIZE} people.` },
};

// The return page sends the buyer back here with one of these.
const returnText: Record<string, string> = {
  open: "The payment did not finish. You can try again.",
  error: "We could not check the payment. Try again, or write to us.",
};

const errorText: Record<string, string> = {
  owned: "You already have Ariakit Plus with a personal license.",
  processing:
    "Your payment is on its way. The license shows in your account when Stripe confirms it.",
  replaced:
    "You started this checkout on another page. Pay there, or try again here.",
  unavailable: "Ariakit Plus is not on sale here yet.",
};

function readSearch() {
  const search = new URLSearchParams(globalThis.location?.search);
  const license = search.get("license");
  return {
    license: isLicense(license) ? license : "personal",
    code: search.get("code"),
    status: search.get("checkout"),
  };
}

/**
 * The checkout of Ariakit Plus. The page is the same file for everyone, so the
 * price and the payment come from the server through this component.
 */
export function Checkout() {
  const { data, isPending, error, refetch } = authClient.useSession();
  const [initial] = useState(readSearch);
  const [license, setLicense] = useState<License>(initial.license);

  const choose = (value: License) => {
    setLicense(value);
    // A reload or a sign-in keeps the license.
    const url = new URL(window.location.href);
    url.searchParams.set("license", value);
    url.searchParams.delete("checkout");
    window.history.replaceState(null, "", url);
  };

  // The session is read again each time the buyer comes back to the page. When
  // that fails, the last answer stays, and so must the payment form, because
  // the buyer can be in the middle of a payment.
  if (error && !data) {
    return (
      <div className="grid justify-items-start gap-4">
        <p role="alert">We could not load your account.</p>
        <Button $kind="bevel" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (isPending) {
    return <p role="status">Loading…</p>;
  }

  const status = getOwn(returnText, initial.status);
  return (
    <div className="grid gap-8">
      {status && <p role="alert">{status}</p>}
      <RadioGroup
        label="License"
        value={license}
        setValue={(value) => {
          if (isLicense(value)) choose(value);
        }}
      >
        <RadioCardGrid $minItemSize="10rem">
          {(["personal", "team"] as const).map((value) => (
            <RadioCard key={value} value={value} $orientation="vertical">
              <RadioCardCheck />
              <RadioCardContent>
                <RadioCardLabel>{licenseText[value].label}</RadioCardLabel>
                <RadioCardDescription $truncate={false}>
                  {licenseText[value].description}
                </RadioCardDescription>
              </RadioCardContent>
            </RadioCard>
          ))}
        </RadioCardGrid>
      </RadioGroup>
      <p>One payment. Access for life, with all updates.</p>
      {data ? (
        // A new account, such as after a sign-in in another tab, starts a new
        // checkout, which gives the license to that account.
        <Payment
          key={`${data.user.id}:${license}`}
          license={license}
          code={initial.code}
        />
      ) : (
        <>
          <PublicOffer license={license} code={initial.code} />
          <SignInFirst />
        </>
      )}
    </div>
  );
}

function isOfferList(value: unknown): value is { offers: Offer[] } {
  if (!value || typeof value !== "object") return false;
  return "offers" in value && Array.isArray(value.offers);
}

/**
 * The price for a visitor who is not signed in, from the offer that each data
 * center keeps for a minute. A promotion for one account shows after the
 * sign-in.
 */
function PublicOffer(props: PaymentProps) {
  // Each try is a new component, which starts in its loading state.
  const [attempt, setAttempt] = useState(0);
  return (
    <PublicOfferAttempt
      key={attempt}
      {...props}
      onRetry={() => setAttempt((value) => value + 1)}
    />
  );
}

function PublicOfferAttempt({ license, code, onRetry }: PaymentAttemptProps) {
  const [offers, setOffers] = useState<Offer[] | "error" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const query = code ? `?${new URLSearchParams({ code })}` : "";
    fetch(`/api/plus/offer${query}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) =>
        setOffers(isOfferList(body) ? body.offers : "error"),
      )
      .catch(() => {
        if (controller.signal.aborted) return;
        setOffers("error");
      });
    return () => controller.abort();
  }, [code]);

  if (!offers) return null;
  if (offers === "error") {
    return (
      <div className="grid justify-items-start gap-4">
        <p role="alert">We could not load the price.</p>
        <Button $kind="bevel" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  const offer = offers.find((item) => item.license === license);
  if (!offer) return <p>{errorText.unavailable}</p>;
  return <Summary offer={offer} />;
}

function SignInFirst() {
  const next = `${window.location.pathname}${window.location.search}`;
  return (
    <div className="grid justify-items-start gap-4">
      <p>Sign in to buy Ariakit Plus. The license goes to your account.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          $kind="bevel"
          render={<a href={withNext(SIGN_IN_PATH, next)} />}
        >
          Sign in
        </Button>
        <Button
          $kind="bevel"
          render={<a href={withNext(SIGN_UP_PATH, next)} />}
        >
          Create an account
        </Button>
      </div>
    </div>
  );
}

interface CheckoutAnswer {
  clientSecret: string;
  publishableKey: string;
  offer: Offer;
}

type PaymentState =
  | { type: "loading" }
  | { type: "error"; error: string }
  | { type: "ready"; answer: CheckoutAnswer };

function isCheckoutAnswer(value: unknown): value is CheckoutAnswer {
  if (!value || typeof value !== "object") return false;
  return "clientSecret" in value && "publishableKey" in value;
}

interface PaymentProps {
  license: License;
  code: string | null;
}

/** Starts a Checkout Session for the license, and shows its form. */
function Payment(props: PaymentProps) {
  // Each try is a new component, which starts in its loading state.
  const [attempt, setAttempt] = useState(0);
  return (
    <PaymentAttempt
      key={attempt}
      {...props}
      onRetry={() => setAttempt((value) => value + 1)}
    />
  );
}

interface PaymentAttemptProps extends PaymentProps {
  onRetry: () => void;
}

function PaymentAttempt({ license, code, onRetry }: PaymentAttemptProps) {
  const [state, setState] = useState<PaymentState>({ type: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    const start = async () => {
      const response = await fetch("/api/plus/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ license, code }),
        signal: controller.signal,
      });
      const body: unknown = await response.json().catch(() => null);
      if (response.ok && isCheckoutAnswer(body)) {
        setState({ type: "ready", answer: body });
        return;
      }
      const error =
        body && typeof body === "object" && "error" in body
          ? String(body.error)
          : "stripe";
      setState({ type: "error", error });
    };
    start().catch((error: unknown) => {
      if (controller.signal.aborted) return;
      console.error(error);
      setState({ type: "error", error: "network" });
    });
    return () => controller.abort();
  }, [license, code]);

  if (state.type === "loading") {
    return <p role="status">Preparing the payment…</p>;
  }
  if (state.type === "error") {
    if (state.error === "owned") {
      return (
        <div className="grid justify-items-start gap-4">
          <p role="alert">{errorText.owned}</p>
          <Button $kind="bevel" render={<a href={ACCOUNT_PATH} />}>
            Open your account
          </Button>
        </div>
      );
    }
    return (
      <div className="grid justify-items-start gap-4">
        <p role="alert">
          {getOwn(errorText, state.error) ?? "We could not start the payment."}
        </p>
        <Button $kind="bevel" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }
  return <Order answer={state.answer} />;
}

function useDarkMode() {
  return useSyncExternalStore(
    (callback) => {
      const query = window.matchMedia("(prefers-color-scheme: dark)");
      query.addEventListener("change", callback);
      const unsubscribe = subscribeAppTheme(callback);
      return () => {
        query.removeEventListener("change", callback);
        unsubscribe();
      };
    },
    () => {
      const theme = document.documentElement.dataset.theme;
      if (theme) return theme === "dark";
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    },
    () => false,
  );
}

function getAppearance(dark: boolean): Appearance {
  return { theme: dark ? "night" : "stripe" };
}

interface OrderProps {
  answer: CheckoutAnswer;
}

function Order({ answer }: OrderProps) {
  const { clientSecret, publishableKey, offer } = answer;
  const dark = useDarkMode();
  // Stripe's script loads once for the key, and from Stripe's own site.
  const stripe = useMemo(() => loadStripe(publishableKey), [publishableKey]);
  // The provider starts the form once, and sends a new appearance to it.
  const options = useMemo(
    () => ({ clientSecret, appearance: getAppearance(dark) }),
    [clientSecret, dark],
  );
  return (
    <div className="grid gap-6">
      <Summary offer={offer} />
      {offer.credit > 0 && (
        <p>
          Your personal license counts toward this team and ends when the team
          starts. You get the first seat of the team.
        </p>
      )}
      <CheckoutFormProvider stripe={stripe} options={options}>
        <PaymentForm />
      </CheckoutFormProvider>
      <p className="text-sm">
        By paying, you agree to the{" "}
        <Link href={LICENSE_URL}>Ariakit Plus License</Link>.
      </p>
    </div>
  );
}

function Summary({ offer }: { offer: Offer }) {
  const { currency, amount, credit, total, promotion } = offer;
  const discount = amount - credit - total;
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
      <dt>Ariakit Plus, {licenseText[offer.license].label.toLowerCase()}</dt>
      <dd className="text-end">{formatAmount(amount, currency)}</dd>
      {credit > 0 && (
        <>
          <dt>Your personal license</dt>
          <dd className="text-end">−{formatAmount(credit, currency)}</dd>
        </>
      )}
      {promotion && discount > 0 && (
        <>
          <dt>{promotion.percentOff}% off</dt>
          <dd className="text-end">−{formatAmount(discount, currency)}</dd>
        </>
      )}
      <dt className="font-semibold">Total before tax</dt>
      <dd className="text-end font-semibold">
        {formatAmount(total, currency)}
      </dd>
    </dl>
  );
}

function PaymentForm() {
  const result = useCheckoutForm();
  const checkout = result.type === "success" ? result.checkout : null;

  if (result.type === "error") {
    return (
      <div className="grid justify-items-start gap-4">
        <p role="alert">We could not load the payment form.</p>
        <Button $kind="bevel" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </div>
    );
  }
  return (
    <CheckoutForm
      onConfirm={(event) => {
        // Stripe shows its own errors in the form, and a successful payment
        // goes to the return page of the session.
        void checkout?.confirm({ formConfirmEvent: event });
      }}
    />
  );
}
