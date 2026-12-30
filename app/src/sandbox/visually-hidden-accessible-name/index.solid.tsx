import { Button, VisuallyHidden } from "@ariakit/solid";

export default function Example() {
  return (
    <Button>
      <span aria-hidden="true">↶</span>
      <VisuallyHidden>Undo</VisuallyHidden>
    </Button>
  );
}
