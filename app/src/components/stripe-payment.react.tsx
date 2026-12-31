/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { button } from "@ariakit/ui/styles/button";
import { input, inputField, inputLabel } from "@ariakit/ui/styles/input";
import geist from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?inline";
import {
  CheckoutForm,
  CheckoutFormProvider,
  useCheckoutForm,
} from "@stripe/react-stripe-js/checkout";
import type { StripeCheckoutFormSdkOptions } from "@stripe/stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { subscribeAppTheme } from "#app/lib/app-theme.ts";

// Stripe's frame cannot inherit the page's fonts. Inline the same Latin subset
// that the page preloads so the frame can use it across origins.
const fonts: StripeCheckoutFormSdkOptions["fonts"] = [
  {
    family: "Geist Variable",
    src: `url("${geist}") format("woff2")`,
    weight: "100 900",
    display: "swap",
  },
];

function getAppearance(
  field: CSSStyleDeclaration,
  label: CSSStyleDeclaration,
  pay: CSSStyleDeclaration,
): StripeCheckoutFormSdkOptions["appearance"] {
  const mode = document.documentElement.dataset.theme;
  const dark = mode
    ? mode === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = dark ? "night" : "stripe";

  // Stripe needs sRGB colors. Paint each color over the field so a translucent
  // border has the same contrast in the frame as on the page.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return { theme };
  const color = (value: string, opacity = 1) => {
    context.globalAlpha = 1;
    context.fillStyle = field.backgroundColor;
    context.fillRect(0, 0, 1, 1);
    context.globalAlpha = opacity;
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const { data } = context.getImageData(0, 0, 1, 1);
    return `#${Array.from(data.slice(0, 3), (channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  };
  const focus = color(field.outlineColor);
  return {
    theme,
    inputs: "spaced",
    labels: "above",
    disableAnimations: matchMedia("(prefers-reduced-motion: reduce)").matches,
    variables: {
      fontFamily: '"Geist Variable", system-ui, sans-serif',
      fontSizeBase: field.fontSize,
      fontSizeSm: label.fontSize,
      fontLineHeight: "1.5",
      fontWeightNormal: field.fontWeight,
      fontWeightMedium: label.fontWeight,
      fontWeightBold: "600",
      colorBackground: color(field.backgroundColor),
      colorText: color(field.color),
      colorPrimary: focus,
      colorTextSecondary: color(field.color, 0.76),
      colorTextPlaceholder: color(field.color, 0.62),
      accessibleColorOnColorPrimary: dark ? "#000000" : "#ffffff",
      borderRadius: field.borderTopLeftRadius,
      spacingUnit: "4px",
      gridRowSpacing: "16px",
      gridColumnSpacing: "12px",
      inputColorBorder: color(field.borderTopColor),
      inputBoxShadow: "none",
      inputFocusColorBorder: focus,
      focusOutline: `2px solid ${focus}`,
      focusBoxShadow: "none",
      inputFocusBoxShadow: `0 0 0 1px ${focus}`,
      labelColorText: color(label.color),
      labelFontSize: label.fontSize,
      labelFontWeight: label.fontWeight,
      labelSpacing: label.paddingBottom,
      buttonColorBackground: color(pay.backgroundColor),
      buttonColorText: color(pay.color),
      buttonBorderRadius: pay.borderTopLeftRadius,
      buttonFontSize: pay.fontSize,
      buttonFontWeight: pay.fontWeight,
      buttonPadding: "11px 16px",
      buttonBoxShadow: "none",
      accordionItemLabelSelectedColorText: focus,
      accordionItemLabelFontWeight: label.fontWeight,
      accordionItemLabelSelectedFontWeight: label.fontWeight,
      accordionItemTriggerSelectedColor: focus,
    },
  };
}

export interface StripePaymentProps {
  clientSecret: string;
  publishableKey: string;
  /**
   * Called when the payment is over and the buyer is still on this page. A
   * payment that needs another page, such as one at a bank, goes to the return
   * page of the session instead.
   */
  onComplete: () => void;
  /** Called when the form shows its fields. */
  onReady: () => void;
  /** Called when the form cannot load, such as without Stripe's script. */
  onError: () => void;
}

/**
 * Stripe's form for a Checkout Session, with the look of the fields and buttons
 * of the site.
 */
export function StripePayment({
  clientSecret,
  publishableKey,
  onComplete,
  onReady,
  onError,
}: StripePaymentProps) {
  const fieldRef = useRef<HTMLSpanElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const payRef = useRef<HTMLSpanElement>(null);
  const [options, setOptions] = useState<StripeCheckoutFormSdkOptions>();
  // Stripe's script loads once for the key, and from Stripe's own site.
  const stripe = useMemo(() => loadStripe(publishableKey), [publishableKey]);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    const label = labelRef.current;
    const pay = payRef.current;
    if (!field || !label || !pay) return;

    const update = () => {
      const appearance = getAppearance(
        getComputedStyle(field),
        getComputedStyle(label),
        getComputedStyle(pay),
      );
      setOptions({ clientSecret, fonts, appearance });
    };
    update();
    const unsubscribe = subscribeAppTheme(update);
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const contrast = matchMedia("(prefers-contrast: more)");
    scheme.addEventListener("change", update);
    motion.addEventListener("change", update);
    contrast.addEventListener("change", update);
    return () => {
      unsubscribe();
      scheme.removeEventListener("change", update);
      motion.removeEventListener("change", update);
      contrast.removeEventListener("change", update);
    };
  }, [clientSecret]);
  return (
    <>
      {/* The form lives in a Stripe iframe. Read the recipes here so it follows
          the site's accent, canvas and corner settings too. */}
      <div hidden>
        <span {...inputField.jsx({})}>
          <span ref={labelRef} {...inputLabel.jsx({})} />
          <span ref={fieldRef} {...input.jsx({})} />
        </span>
        <span ref={payRef} {...button.jsx({ $layer: "brand" })} />
      </div>
      {options && (
        <CheckoutFormProvider stripe={stripe} options={options}>
          <PaymentForm
            onComplete={onComplete}
            onReady={onReady}
            onError={onError}
          />
        </CheckoutFormProvider>
      )}
    </>
  );
}

type PaymentFormProps = Pick<
  StripePaymentProps,
  "onComplete" | "onReady" | "onError"
>;

function PaymentForm({ onComplete, onReady, onError }: PaymentFormProps) {
  const result = useCheckoutForm();
  const checkout = result.type === "success" ? result.checkout : null;
  const failed = result.type === "error";
  const handleError = useEffectEvent(onError);

  useEffect(() => {
    if (!failed) return;
    handleError();
  }, [failed]);

  if (failed) return null;
  return (
    <CheckoutForm
      onReady={onReady}
      onLoadError={onError}
      onConfirm={async (event) => {
        // Stripe shows its own errors in the form.
        const confirmation = await checkout?.confirm({
          formConfirmEvent: event,
          redirect: "if_required",
        });
        if (confirmation?.type !== "success") return;
        const { status } = confirmation.session;
        if (status.type !== "complete") return;
        onComplete();
      }}
    />
  );
}
