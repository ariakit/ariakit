import {
  Input,
  InputField,
  InputLabel,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  RadioField,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId, useState } from "react";

export default function Example() {
  const id = useId();
  const [source, setSource] = useState<string | number | null>(null);
  // Keep the text here so it survives unmounting the field when Other is
  // unchecked.
  const [otherSource, setOtherSource] = useState("");
  return (
    <div className="grid w-[24rem] max-w-full gap-3">
      <RadioGroup
        label="How did you hear about us?"
        value={source}
        setValue={setSource}
      >
        <RadioList>
          <RadioField value="search">Search engine</RadioField>
          <RadioField value="friend">A friend or colleague</RadioField>
          <RadioField value="social">Social media</RadioField>
          <RadioField value="other">Other</RadioField>
        </RadioList>
      </RadioGroup>
      {/* Arrow keys skip non-options. Put the field after the group and Other
          last so the two stay together. */}
      {source === "other" && (
        <InputField>
          <InputLabel htmlFor={id}>Where did you hear about us?</InputLabel>
          <Input
            id={id}
            name="otherSource"
            value={otherSource}
            onChange={(event) => setOtherSource(event.target.value)}
          />
        </InputField>
      )}
    </div>
  );
}
