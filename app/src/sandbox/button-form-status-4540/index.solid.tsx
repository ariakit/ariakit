import { Button } from "@ariakit/solid/button";
import { createSignal, onSettled } from "solid-js";

interface FormProps {
  label: string;
  native?: boolean;
  accessibleWhenDisabled?: boolean;
  renderedSubmit?: boolean;
}

function Form(props: FormProps) {
  const [pending, setPending] = createSignal(false);
  const [clicks, setClicks] = createSignal(0);
  let timer: ReturnType<typeof setTimeout>;
  onSettled(() => () => clearTimeout(timer));

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    setPending(true);
    timer = setTimeout(() => setPending(false), 3000);
  };

  const onClick = (event: MouseEvent) => {
    if (props.native && pending()) {
      event.preventDefault();
      return;
    }

    setClicks((count) => count + 1);
  };

  return (
    <form aria-label={props.label} onSubmit={onSubmit}>
      {props.native ? (
        <button
          type="submit"
          disabled={pending() && !props.accessibleWhenDisabled}
          aria-disabled={
            pending() && props.accessibleWhenDisabled ? "true" : undefined
          }
          data-click-count={clicks()}
          onClick={onClick}
        >
          {pending() ? "Pending" : props.label}
        </button>
      ) : (
        <Button
          type={props.renderedSubmit ? "button" : "submit"}
          render={
            props.renderedSubmit
              ? (attrs) => <button {...attrs} type="submit" />
              : undefined
          }
          disabled={pending()}
          accessibleWhenDisabled={props.accessibleWhenDisabled}
          data-click-count={clicks()}
          onClick={onClick}
        >
          {pending() ? "Pending" : props.label}
        </Button>
      )}
    </form>
  );
}

export default function Example() {
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <Form label="AriakitButton" />
      <Form label="AriakitButton rendered submit" renderedSubmit />
      <Form label="AriakitButton focusable" accessibleWhenDisabled />
      <Form label="NativeButton" native />
      <Form label="NativeButton focusable" native accessibleWhenDisabled />
    </div>
  );
}
