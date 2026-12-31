import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import {
  CopyButton,
  CopyButtonIcon,
  CopyButtonLabel,
} from "@ariakit/ui/components/copy-button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { TextFrame } from "@ariakit/ui/components/text-frame.ariakit.react";
import { useId } from "react";

const HEX = "#4f46e5";

const formats = [
  { name: "HEX", value: HEX },
  { name: "RGB", value: "rgb(79 70 229)" },
  { name: "OKLCH", value: "oklch(51.1% 0.23 277)" },
];

export default function Example() {
  const headingId = useId();
  return (
    <Frame $layer $border $rounded="xl" $p={1} className="w-88 max-w-full">
      {/* $layer would adjust the color for contrast. A background shows the
          exact color, and the class keeps it in forced colors mode, such as a
          Windows contrast theme. */}
      <Frame
        $border
        $rounded="lg"
        className="h-28 forced-color-adjust-none"
        style={{ backgroundColor: HEX }}
      />
      {/* The text frame lines the name up with the labels of the buttons. */}
      <TextFrame $p={2} render={<Heading id={headingId} $level={4} />}>
        Indigo
      </TextFrame>
      <ButtonGroup aria-labelledby={headingId} $layout="vertical" $p={0}>
        {formats.map((format) => (
          <CopyButton key={format.name} value={format.value} parts={false}>
            <CopyButtonLabel $grow>
              <span className="sr-only">Copy </span>
              <span className="font-mono">{format.value}</span>
            </CopyButtonLabel>
            <ButtonSlot $kind="text" $ink={70}>
              {format.name}
            </ButtonSlot>
            <CopyButtonIcon />
          </CopyButton>
        ))}
      </ButtonGroup>
    </Frame>
  );
}
