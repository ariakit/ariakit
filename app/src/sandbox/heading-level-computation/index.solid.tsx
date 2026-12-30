import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";

interface NestedHeadingLevelsProps {
  children: JSX.Element;
  count: number;
}

function NestedHeadingLevels(props: NestedHeadingLevelsProps) {
  if (!props.count) return props.children;
  return (
    <Ariakit.HeadingLevel>
      <NestedHeadingLevels count={props.count - 1}>
        {props.children}
      </NestedHeadingLevels>
    </Ariakit.HeadingLevel>
  );
}

export default function Example() {
  return (
    <div>
      <Ariakit.Heading>Standalone heading</Ariakit.Heading>

      <Ariakit.HeadingLevel level={3}>
        <Ariakit.Heading render={(props) => <div {...props} />}>
          Rendered heading
        </Ariakit.Heading>
      </Ariakit.HeadingLevel>

      <NestedHeadingLevels count={8}>
        <Ariakit.Heading>Clamped heading</Ariakit.Heading>
      </NestedHeadingLevels>

      <Ariakit.HeadingLevel>
        <Ariakit.Heading>Document heading</Ariakit.Heading>
        <Ariakit.HeadingLevel>
          <Ariakit.Heading>First section</Ariakit.Heading>
          <p>First section content</p>
        </Ariakit.HeadingLevel>
        <Ariakit.HeadingLevel>
          <Ariakit.Heading>Second section</Ariakit.Heading>
          <p>Second section content</p>
        </Ariakit.HeadingLevel>
      </Ariakit.HeadingLevel>
    </div>
  );
}
