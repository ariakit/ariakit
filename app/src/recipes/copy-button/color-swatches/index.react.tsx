import {
  ButtonContent,
  ButtonDescription,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  CopyButton,
  CopyButtonIcon,
  CopyButtonLabel,
} from "@ariakit/ui/components/copy-button.ariakit.react";

const colors = [
  { name: "Indigo", hex: "#4f46e5" },
  { name: "Rose", hex: "#e11d48" },
  { name: "Amber", hex: "#d97706" },
  { name: "Emerald", hex: "#059669" },
  { name: "Ink", hex: "#0f172a" },
  { name: "Mist", hex: "#f1f5f9" },
];

export default function Example() {
  return (
    <div className="@container/colors w-lg max-w-full">
      <div
        role="group"
        aria-label="Brand colors"
        className="grid gap-2 @[30rem]/colors:grid-cols-2"
      >
        {colors.map((color) => (
          <CopyButton
            key={color.hex}
            value={color.hex}
            parts={false}
            $border
            $rounded="xl"
          >
            {/* $layer would adjust the color for contrast. A background shows
                the exact color that the button copies, and the class keeps it
                in forced colors mode, such as a Windows contrast theme. */}
            <ButtonSlot $kind="thumbnail" $aspect="square" $rowSpan={2}>
              <span
                className="forced-color-adjust-none"
                style={{ backgroundColor: color.hex }}
              />
            </ButtonSlot>
            <ButtonContent>
              <CopyButtonLabel>
                <span className="sr-only">Copy </span>
                {color.name}
              </CopyButtonLabel>
              {/* The feedback replaces only the label, so this value tells what
                  was copied. */}
              <ButtonDescription className="font-mono">
                {color.hex}
              </ButtonDescription>
            </ButtonContent>
            <CopyButtonIcon $rowSpan={2} />
          </CopyButton>
        ))}
      </div>
    </div>
  );
}
