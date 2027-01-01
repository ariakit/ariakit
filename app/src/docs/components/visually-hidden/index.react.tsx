import { Button, VisuallyHidden } from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { UndoIcon } from "lucide-react";

export default function Example() {
  return (
    <Button {...button.jsx({ $lightnessPush: true })}>
      <UndoIcon className="size-[1em]" />
      <VisuallyHidden>Undo</VisuallyHidden>
    </Button>
  );
}
