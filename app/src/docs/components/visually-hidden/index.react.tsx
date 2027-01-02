import { Button, VisuallyHidden } from "@ariakit/react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { IconArrowBackUp } from "@tabler/icons-react";

export default function Example() {
  return (
    <Button {...button.jsx({ $lightnessPush: true })}>
      <ButtonSlot>
        <IconArrowBackUp aria-hidden />
      </ButtonSlot>
      <VisuallyHidden>Undo</VisuallyHidden>
    </Button>
  );
}
