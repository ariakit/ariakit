import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxDescription,
  ComboboxError,
  ComboboxField,
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { useId, useRef, useState } from "react";
import type { Ref } from "react";

const reasons = ["Check-up", "Vaccination", "Dental cleaning", "Skin problem"];

const vets = [
  { name: "Dr. Okafor", reasons: ["Check-up", "Vaccination"] },
  { name: "Dr. Lindqvist", reasons: ["Check-up", "Dental cleaning"] },
  {
    name: "Dr. Moreau",
    reasons: ["Vaccination", "Dental cleaning", "Skin problem"],
  },
];

interface SelectFieldProps {
  selectRef: Ref<HTMLButtonElement>;
  label: string;
  value: string;
  setValue: (value: string) => void;
  options: string[];
  placeholder: string;
  hint: string;
  /** Shows in place of the hint, so the form keeps its height. */
  error?: string;
  disabled?: boolean;
}

function SelectField({
  selectRef,
  label,
  value,
  setValue,
  options,
  placeholder,
  hint,
  error,
  disabled,
}: SelectFieldProps) {
  const id = useId();
  return (
    <ComboboxProvider selectedValue={value} setSelectedValue={setValue}>
      <ComboboxField>
        <ComboboxSelectLabel>{label}</ComboboxSelectLabel>
        <ComboboxSelect
          ref={selectRef}
          placeholder={placeholder}
          disabled={disabled}
          aria-required
          aria-invalid={!!error}
          aria-describedby={id}
        />
        {error ? (
          <ComboboxError id={id}>{error}</ComboboxError>
        ) : (
          <ComboboxDescription id={id}>{hint}</ComboboxDescription>
        )}
      </ComboboxField>
      <ComboboxPopover>
        {options.map((option) => (
          <ComboboxItem key={option} value={option} checkmark="after" />
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

export default function Example() {
  const reasonRef = useRef<HTMLButtonElement>(null);
  const vetRef = useRef<HTMLButtonElement>(null);
  const [reason, setReason] = useState("");
  const [vet, setVet] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const availableVets = vets.filter((vet) => vet.reasons.includes(reason));
  const complete = reason !== "" && vet !== "";

  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={
        <form
          aria-label="Book a visit"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            // The focus goes to the first field without a value, and screen
            // readers read its error.
            if (!reason) {
              reasonRef.current?.focus();
            } else if (!vet) {
              vetRef.current?.focus();
            }
          }}
        />
      }
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <p className="text-lg font-semibold">Book a visit for Olive</p>
        <p className="ak-ink-70 text-sm">Cat, 3 years old</p>
      </div>
      <SelectField
        selectRef={reasonRef}
        label="Reason"
        value={reason}
        setValue={(reason) => {
          setReason(reason);
          setVet("");
          setSubmitted(false);
        }}
        options={reasons}
        placeholder="Choose a reason"
        hint="It sets how long the visit takes."
        error={submitted && !reason ? "Choose a reason for the visit." : ""}
      />
      <SelectField
        selectRef={vetRef}
        label="Vet"
        value={vet}
        setValue={(vet) => {
          setVet(vet);
          // Another choice is a new request, so the last answer goes away.
          setSubmitted(false);
        }}
        options={availableVets.map((vet) => vet.name)}
        placeholder="Choose a vet"
        hint={
          reason
            ? `${availableVets.length} of our vets do this.`
            : "Choose a reason first."
        }
        error={submitted && reason && !vet ? "Choose a vet." : ""}
        disabled={!reason}
      />
      <div className="grid gap-3">
        <Button type="submit" $layer="brand">
          <ButtonLabel>Request a time</ButtonLabel>
        </Button>
        {/* The answer takes the place of the note, so nothing moves. */}
        <p role="status" className="ak-ink-70 text-center text-sm">
          {submitted && complete
            ? `${vet} will text you a time today.`
            : "Free to cancel until the day before."}
        </p>
      </div>
    </Frame>
  );
}
