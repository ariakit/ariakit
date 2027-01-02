import * as ak from "@ariakit/react";
import { input, inputField, inputLabel } from "@ariakit/ui/styles/input";

interface Answers {
  title?: string;
  // TODO: Use the numeric question ID alone as the key after this bug is fixed.
  // https://github.com/ariakit/ariakit/issues/8902
  [questionKey: `q${number}`]: string;
}

interface Values {
  answers?: Answers;
}

export default function Example() {
  const defaultValues: Values = {};
  const form = ak.useFormStore({ defaultValues });
  const title = ak.useFormValue<string | undefined>(form, "answers.title");
  const answer = ak.useFormValue<string | undefined>(form, "answers.q0");
  return (
    <ak.Form store={form} aria-label="Survey" className="grid gap-4">
      <div {...inputField.jsx()}>
        <ak.FormLabel name="answers.title" {...inputLabel.jsx()}>
          Survey title
        </ak.FormLabel>
        <ak.FormInput
          name="answers.title"
          value={title ?? ""}
          {...input.jsx()}
        />
      </div>
      <div {...inputField.jsx()}>
        <ak.FormLabel name="answers.q0" {...inputLabel.jsx()}>
          Answer 0
        </ak.FormLabel>
        <ak.FormInput name="answers.q0" value={answer ?? ""} {...input.jsx()} />
      </div>
      <p>{`Title: ${title || "Empty"} | Answer: ${answer || "Empty"}`}</p>
    </ak.Form>
  );
}
