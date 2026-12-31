import { Button, Group, GroupLabel } from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function PlaybackSettings() {
  const [id, setId] = createSignal<string>();
  const [name, setName] = createSignal<string>();
  const [visible, setVisible] = createSignal(true);
  return (
    <Group
      aria-label={name()}
      wrapInstance={(element) => <main>{element()}</main>}
    >
      {visible() && <GroupLabel id={id()}>Playback</GroupLabel>}
      <Button {...styles(button)} onClick={() => setId("playback")}>
        Set label ID
      </Button>
      <Button
        {...styles(button)}
        onClick={() => setName(name() ? undefined : "Audio")}
      >
        Toggle name
      </Button>
      <Button {...styles(button)} onClick={() => setVisible(false)}>
        Remove label
      </Button>
    </Group>
  );
}

export default function Example() {
  const [settings, setSettings] = createSignal(false);
  return (
    <>
      <Group>
        <Button>Bold</Button>
        <Button>Italic</Button>
        <Button>Underline</Button>
      </Group>
      <Button {...styles(button)} onClick={() => setSettings(true)}>
        Playback settings
      </Button>
      {settings() && <PlaybackSettings />}
    </>
  );
}
