import * as ak from "@ariakit/react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { OptionLabel } from "@ariakit/ui/components/option.ariakit.react";
import { option } from "@ariakit/ui/styles/option";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

interface ActionListProps {
  label: string;
  virtualFocus?: boolean;
}

function ActionList({ label, virtualFocus }: ActionListProps) {
  return (
    <ak.CompositeProvider orientation="vertical" virtualFocus={virtualFocus}>
      <Frame
        $border
        $p={1}
        className="grid w-48"
        render={<ak.Composite role="listbox" aria-label={label} />}
      >
        <ak.CompositeItem role="option" {...option.jsx()}>
          Share
        </ak.CompositeItem>
        <ak.CompositeItem role="option" {...option.jsx()}>
          Duplicate
        </ak.CompositeItem>
        <ak.CompositeItem
          role="option"
          disabled
          accessibleWhenDisabled
          {...option.jsx()}
        >
          Archive
        </ak.CompositeItem>
        <ak.CompositeItem
          role="option"
          aria-selected
          {...option.jsx({ $selectedLayer: "brand" })}
        >
          Pin
        </ak.CompositeItem>
        <ak.CompositeItem role="option" {...option.jsx()}>
          <OptionLabel $text="danger">Remove</OptionLabel>
          <Badge>New</Badge>
        </ak.CompositeItem>
      </Frame>
    </ak.CompositeProvider>
  );
}

export default function OptionExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Focus on the option"
        description="Arrow keys move the focus to each option, as in a menu. The brand fill marks the focused one."
        code={`
          <ak.CompositeProvider orientation="vertical">
            <ak.Composite role="listbox">
              <ak.CompositeItem role="option" {...option.jsx()}>
                Share
              </ak.CompositeItem>
            </ak.Composite>
          </ak.CompositeProvider>
        `}
      >
        <ActionList label="Focus on the option" />
      </Example>

      <Example
        title="Focus on the list"
        description="Arrow keys move the highlight while the list or its field keeps the focus, as in a command menu."
        code={`
          <ak.CompositeProvider orientation="vertical" virtualFocus>
            <ak.Composite role="listbox">
              <ak.CompositeItem role="option" {...option.jsx()}>
                Share
              </ak.CompositeItem>
            </ak.Composite>
          </ak.CompositeProvider>
        `}
      >
        <ActionList label="Focus on the list" virtualFocus />
      </Example>
    </ExampleGrid>
  );
}
