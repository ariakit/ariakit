import { Button } from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";

export default function Example() {
  return (
    <Button
      disabled
      accessibleWhenDisabled
      {...button.jsx({ $layer: "brand", className: "min-w-26" })}
    >
      Save
    </Button>
  );
}
