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
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardDescription,
  CheckboxCardLabel,
  CheckboxCardSlot,
  CheckboxField,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { InputError } from "@ariakit/ui/components/input.ariakit.react";
import { useState } from "react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

const error = "Check the box to go on.";

const toppings = ["Salmon", "Egg", "Carrots"];
const maxToppings = 2;
const limit = "Clear one to pick another.";

function TermsField() {
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="grid gap-2">
      <CheckboxField
        required
        checked={agreed}
        onChange={(event) => setAgreed(event.currentTarget.checked)}
        aria-invalid={!agreed || undefined}
        aria-describedby={agreed ? undefined : "checkbox-drawing-error"}
      >
        I agree to the terms
      </CheckboxField>
      {/* The error keeps its place while it's hidden. */}
      <InputError
        id="checkbox-drawing-error"
        className={agreed ? "invisible" : undefined}
      >
        {error}
      </InputError>
    </div>
  );
}

function ToppingCards() {
  const [selected, setSelected] = useState(["Salmon", "Egg"]);
  const full = selected.length >= maxToppings;
  return (
    <div className="grid w-full gap-2">
      <ak.CheckboxProvider value={selected} setValue={setSelected}>
        <CheckboxList>
          {toppings.map((topping) => (
            <CheckboxCard
              key={topping}
              value={topping}
              disabled={full && !selected.includes(topping)}
            >
              <CheckboxCardLabel>{topping}</CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
          ))}
        </CheckboxList>
      </ak.CheckboxProvider>
      <p role="status" className="ak-ink-70 min-h-[2lh]">
        {selected.length} of {maxToppings} picked. {full && limit}
      </p>
    </div>
  );
}

export default function CheckboxCardHeardDetail() {
  return (
    <HeardRows
      label="What a screen reader reads for a card, an error, a limit, and a switch"
      width="14rem"
    >
      <HeardRow
        element={
          <CheckboxCard className="w-full">
            <CheckboxCardCheck />
            <CheckboxCardContent>
              <CheckboxCardLabel>Warranty</CheckboxCardLabel>
              <CheckboxCardDescription>Two more years</CheckboxCardDescription>
            </CheckboxCardContent>
            <CheckboxCardSlot $kind="text">$89</CheckboxCardSlot>
          </CheckboxCard>
        }
        selector="input"
        longest={{
          name: "Warranty $89",
          role: "checkbox",
          states: ["not checked", "Two more years"],
        }}
      >
        All the text in a card is the name, also the price. Only a{" "}
        <Code>CheckboxCardDescription</Code> comes after it.
      </HeardRow>
      <HeardRow
        element={<TermsField />}
        selector="input"
        longest={{
          name: "I agree to the terms",
          role: "checkbox",
          states: ["not checked", "required", "invalid", error],
        }}
      >
        <Code>aria-describedby</Code> adds the error, and it goes away together
        with <Code>aria-invalid</Code>.
      </HeardRow>
      <HeardRow
        element={<ToppingCards />}
        selector={["input[value=Carrots]", "[role=status]"]}
        longest={[
          {
            name: "Carrots",
            role: "checkbox",
            states: ["not checked", "unavailable"],
          },
          {
            role: "status",
            states: [`${maxToppings} of ${maxToppings} picked. ${limit}`],
          },
        ]}
      >
        A disabled checkbox doesn’t say why people can’t check it, so a status
        does.
      </HeardRow>
      <HeardRow
        element={
          <CheckboxField $mark="switch" defaultChecked>
            Wi-Fi
          </CheckboxField>
        }
        selector="input"
        longest={{ name: "Wi-Fi", role: "switch", states: ["off"] }}
      >
        <Code>$mark="switch"</Code> also sets the <Code>switch</Code> role, so
        most screen readers say on or off.
      </HeardRow>
    </HeardRows>
  );
}
