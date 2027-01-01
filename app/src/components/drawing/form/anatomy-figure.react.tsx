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
import { InputField } from "@ariakit/ui/components/input.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { input, inputErrorText, inputLabel } from "@ariakit/ui/styles/input";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "Form",
    side: "end",
    at: 0.1,
    text: "The form element. It checks the fields, and moves the focus to the first one with an error.",
    props: [
      {
        name: "store",
        text: "The state from useFormStore, with the values and the errors.",
      },
      {
        name: "validateOnChange",
        text: "Whether it checks the fields when a value changes. On by default.",
      },
      {
        name: "resetOnSubmit",
        text: "Whether the fields go back to their default values after it’s sent. On by default.",
      },
    ],
  },
  {
    name: "FormLabel",
    side: "start",
    text: "Names the field. A click on it moves the focus there.",
    props: [{ name: "name", text: "The name of its field." }],
  },
  {
    name: "FormInput",
    side: "start",
    text: "The text field. Its value is in the state of the form.",
    props: [
      {
        name: "name",
        text: "The name of its value, such as form.names.email.",
      },
      { name: "required", text: "Shows an error when it’s empty." },
    ],
  },
  {
    name: "FormDescription",
    side: "end",
    text: "A hint. Screen readers say it with the field.",
    props: [{ name: "name", text: "The name of its field." }],
  },
  {
    name: "FormError",
    side: "start",
    text: "Shows the error of the field, after people leave it or send the form.",
    props: [{ name: "name", text: "The name of its field." }],
  },
  {
    name: "FormSubmit",
    side: "end",
    text: "The button that sends the form. It’s disabled while the form is being sent.",
  },
];

export default function FormAnatomyFigure() {
  const form = ak.useFormStore({
    defaultValues: { email: "" },
    defaultErrors: { email: "Enter your email" },
    defaultTouched: { email: true },
  });
  return (
    <Anatomy
      label="The parts of a form"
      parts={parts}
      defaultPart="FormInput"
      width={288}
    >
      <ak.Form
        data-part="Form"
        store={form}
        aria-label="Newsletter"
        // It shows an error from the start, which a check would take away.
        validateOnChange={false}
        validateOnBlur={false}
        className="grid grid-cols-[minmax(0,1fr)] gap-4"
      >
        <InputField>
          <ak.FormLabel
            data-part="FormLabel"
            name={form.names.email}
            {...inputLabel.jsx()}
          >
            Email
          </ak.FormLabel>
          <ak.FormInput
            data-part="FormInput"
            type="email"
            name={form.names.email}
            {...input.jsx()}
          />
          <ak.FormDescription
            data-part="FormDescription"
            name={form.names.email}
            className="text-sm"
          >
            One message a month
          </ak.FormDescription>
          <ak.FormError
            data-part="FormError"
            name={form.names.email}
            {...inputErrorText.jsx({ $text: "danger", $size: "sm" })}
          />
        </InputField>
        <ak.FormSubmit
          data-part="FormSubmit"
          {...button.jsx({
            $layer: "brand",
            className: "min-w-20 justify-self-end",
          })}
        >
          Join
        </ak.FormSubmit>
      </ak.Form>
    </Anatomy>
  );
}
