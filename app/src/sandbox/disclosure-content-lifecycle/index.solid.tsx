import * as Ariakit from "@ariakit/solid";
import "./style.css";

interface DisclosureExampleProps {
  animated?: boolean | number;
  class?: string;
  content: string;
  label: string;
  unmountOnHide?: boolean;
}

function DisclosureExample(props: DisclosureExampleProps) {
  const store = Ariakit.createDisclosureStore({
    get animated() {
      return props.animated;
    },
  });
  const animatedState = Ariakit.useStoreState(store, "animated");
  const animating = Ariakit.useStoreState(store, "animating");
  const mounted = Ariakit.useStoreState(store, "mounted");

  return (
    <section
      aria-label={props.label}
      data-animated-state={String(animatedState())}
      data-animating-state={String(animating())}
      data-mounted-state={String(mounted())}
    >
      <Ariakit.Disclosure store={store} class="button">
        Toggle {props.label}
      </Ariakit.Disclosure>
      <Ariakit.DisclosureContent
        store={store}
        unmountOnHide={props.unmountOnHide}
        class={props.class}
      >
        {props.content}
      </Ariakit.DisclosureContent>
    </section>
  );
}

export default function Example() {
  return (
    <div>
      <DisclosureExample
        label="No transition"
        content="No transition content"
      />
      <DisclosureExample
        label="Unmount on hide"
        content="Unmounted no transition content"
        unmountOnHide
      />
      <DisclosureExample
        label="Timed unmount"
        content="Timed unmount content"
        animated={1000}
        unmountOnHide
      />
      <DisclosureExample
        label="Mixed transition and animation"
        content="Animated content"
        class="content"
        unmountOnHide
      />
      <DisclosureExample
        label="No animation with duration"
        content="No animation content"
        class="no-animation"
        unmountOnHide
      />
    </div>
  );
}
