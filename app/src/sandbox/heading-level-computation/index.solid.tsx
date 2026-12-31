import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

interface NestedHeadingLevelsProps {
  children: JSX.Element;
  count: number;
}

function NestedHeadingLevels(props: NestedHeadingLevelsProps) {
  if (!props.count) {
    return props.children;
  }

  return (
    <Ariakit.HeadingLevel>
      <NestedHeadingLevels count={props.count - 1}>
        {props.children}
      </NestedHeadingLevels>
    </Ariakit.HeadingLevel>
  );
}

function Outline() {
  const [level, setLevel] = createSignal<1 | 4>(1);
  const [render, setRender] = createSignal<Ariakit.HeadingProps["render"]>(
    () => (props) => <div {...props} />,
  );

  return (
    <Ariakit.HeadingLevel level={level()}>
      <Ariakit.HeadingLevel>
        <Ariakit.Heading>Chapter</Ariakit.Heading>
        <Ariakit.Heading render={render()}>Appendix</Ariakit.Heading>
      </Ariakit.HeadingLevel>
      <Ariakit.Button {...styles(button)} onClick={() => setLevel(4)}>
        Nest chapter
      </Ariakit.Button>
      <Ariakit.Button
        {...styles(button)}
        onClick={() => setRender(() => (props) => <h2 {...props} />)}
      >
        Promote appendix
      </Ariakit.Button>
      <Ariakit.Button {...styles(button)} onClick={() => setRender(undefined)}>
        Restore appendix
      </Ariakit.Button>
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
      <Outline />
    </div>
  );
}
