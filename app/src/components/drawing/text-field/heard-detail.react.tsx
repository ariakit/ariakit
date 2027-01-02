/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import {
  Input,
  InputDescription,
  InputError,
  InputField,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { useState } from "react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

const PIN_ERROR = "Enter 4 digits.";
const PIN_HINT = "It opens the front door.";

function EmailField() {
  return (
    <InputField className="w-full">
      <InputLabel htmlFor="field-drawing-email">Email</InputLabel>
      <Input
        id="field-drawing-email"
        type="email"
        required
        aria-describedby="field-drawing-email-hint"
      />
      <InputDescription id="field-drawing-email-hint">
        We send the receipt here.
      </InputDescription>
    </InputField>
  );
}

function PinField() {
  const [value, setValue] = useState("52");
  const error = !/^\d{4}$/.test(value);
  return (
    <InputField className="w-full">
      <InputLabel htmlFor="field-drawing-pin">Door code</InputLabel>
      <Input
        id="field-drawing-pin"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
        aria-invalid={error}
        aria-describedby={
          error
            ? "field-drawing-pin-error field-drawing-pin-hint"
            : "field-drawing-pin-hint"
        }
      />
      {error && (
        <InputError id="field-drawing-pin-error">{PIN_ERROR}</InputError>
      )}
      <InputDescription id="field-drawing-pin-hint">
        {PIN_HINT}
      </InputDescription>
    </InputField>
  );
}

function NameField() {
  return (
    <InputField className="w-full">
      <InputLabel htmlFor="field-drawing-name">Username</InputLabel>
      <Input
        id="field-drawing-name"
        autoComplete="off"
        defaultValue="marta"
        $edge="success"
        aria-describedby="field-drawing-name-hint"
      />
      <InputDescription id="field-drawing-name-hint" $text="success">
        The name is available.
      </InputDescription>
    </InputField>
  );
}

function AmountField() {
  return (
    <InputField className="w-full">
      <InputLabel htmlFor="field-drawing-amount">Amount</InputLabel>
      <InputGroup>
        <InputSlot aria-hidden $kind="text" $ink={60}>
          $
        </InputSlot>
        <Input
          id="field-drawing-amount"
          inputMode="decimal"
          autoComplete="off"
          defaultValue="250"
          aria-describedby="field-drawing-amount-hint"
        />
      </InputGroup>
      <InputDescription id="field-drawing-amount-hint">
        In US dollars.
      </InputDescription>
    </InputField>
  );
}

export default function TextFieldHeardDetail() {
  return (
    <HeardRows
      label="What a screen reader reads for four text fields"
      width="40%"
    >
      <HeardRow
        selector="input"
        element={<EmailField />}
        longest={{
          name: "Email",
          role: "text field",
          states: ["required", "We send the receipt here."],
        }}
      >
        The label names the field, because its <Code>htmlFor</Code> has the id
        of the field. <Code>aria-describedby</Code> adds the hint.
      </HeardRow>
      <HeardRow
        selector="input"
        element={
          // Room for the error, so the row keeps its height without it.
          <div className="min-h-26.5 w-full">
            <PinField />
          </div>
        }
        longest={{
          name: "Door code",
          role: "text field",
          states: ["520", "invalid", `${PIN_ERROR} ${PIN_HINT}`],
        }}
      >
        <Code>aria-invalid</Code> is the state, and the error comes before the
        hint. Type two more digits to see both change.
      </HeardRow>
      <HeardRow
        selector="input"
        element={<NameField />}
        longest={{
          name: "Username",
          role: "text field",
          states: ["marta", "The name is available."],
        }}
      >
        Nothing says that the edge is green, so the hint says what the color
        means.
      </HeardRow>
      <HeardRow
        selector="input"
        element={<AmountField />}
        longest={{
          name: "Amount",
          role: "text field",
          states: ["250", "In US dollars."],
        }}
      >
        The sign has <Code>aria-hidden</Code>, because the hint says the
        currency.
      </HeardRow>
    </HeardRows>
  );
}
