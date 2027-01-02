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
import { heading } from "@ariakit/ui/styles/heading";
import { input, inputErrorText, inputLabel } from "@ariakit/ui/styles/input";
import { useRef, useState } from "react";
import { Drawing, DrawingBox } from "../drawing.react.tsx";
import { HeardBar, HeardLine } from "../heard.react.tsx";
import { readHeard } from "../heard.ts";
import { useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const error = "Enter the name of the guest.";

export default function FormHeardDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [added, setAdded] = useState(false);
  const form = ak.useFormStore({ defaultValues: { name: "" } });
  const { name } = form.names;

  ak.useFormValidate(form, ({ values }) => {
    if (values.name.trim()) return;
    // The browser has its own message, in the language of the person.
    form.setError(name, error);
  });

  ak.useFormSubmit(form, () => setAdded(true));

  const lines = useMeasure(stageRef, (stage) => {
    const form = stage.querySelector("form");
    const field = stage.querySelector("input");
    if (!form || !field) return null;
    const messages = Array.from(
      stage.querySelectorAll("[role=alert], [role=status]"),
    );
    const message = messages.find((element) => element.textContent);
    return {
      form: readHeard(form),
      field: readHeard(field),
      message: message && readHeard(message),
    };
  });

  return (
    <Drawing label="What a screen reader reads for a form, its field, and its messages">
      <DrawingBox>
        <Stage ref={stageRef}>
          <div className="flex justify-center px-4 py-8">
            <ak.Form
              store={form}
              // The last message goes away when people press Add again.
              onSubmit={() => setAdded(false)}
              aria-labelledby="form-drawing-title"
              className="grid w-full max-w-64 gap-4"
            >
              <div id="form-drawing-title" {...heading.jsx({ $level: 4 })}>
                Add a guest
              </div>
              <InputField>
                <ak.FormLabel name={name} {...inputLabel.jsx()}>
                  Name
                </ak.FormLabel>
                <ak.FormInput
                  name={name}
                  required
                  // The form is empty again after a guest was added, so an
                  // error on blur would show next to the message about it.
                  touchOnBlur={false}
                  autoComplete="off"
                  onInput={() => setAdded(false)}
                  {...input.jsx()}
                />
                <ak.FormError
                  name={name}
                  {...inputErrorText.jsx({
                    $text: "danger",
                    $size: "sm",
                    className: "min-h-lh",
                  })}
                />
              </InputField>
              <div className="flex items-center justify-between gap-4">
                <p role="status" className="min-w-0 text-sm">
                  {added && "The guest was added."}
                </p>
                <ak.FormSubmit {...button.jsx({ $layer: "brand" })}>
                  Add
                </ak.FormSubmit>
              </div>
            </ak.Form>
          </div>
        </Stage>
        <HeardBar className="grid! gap-y-1">
          <HeardLine heard={lines?.form} quiet />
          <HeardLine
            heard={lines?.field}
            longest={{
              name: "Name",
              role: "text field",
              states: ["required", "invalid", error],
            }}
          />
          <HeardLine
            heard={lines?.message}
            longest={{ role: "alert", states: [error] }}
          />
        </HeardBar>
      </DrawingBox>
    </Drawing>
  );
}
