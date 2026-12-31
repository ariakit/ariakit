import { Focusable } from "@ariakit/solid/focusable";
import type { FocusableProps } from "@ariakit/solid/focusable";
import { Role } from "@ariakit/solid/role";

function Textarea(props: FocusableProps<"textarea">) {
  return (
    <Focusable<"textarea">
      {...props}
      render={props.render ?? ((attrs) => <Role.textarea {...attrs} />)}
    />
  );
}

export default function Example() {
  return (
    <label>
      Comment
      <Textarea placeholder="Write your comment, be kind" />
    </label>
  );
}
