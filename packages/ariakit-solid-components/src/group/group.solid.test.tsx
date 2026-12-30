import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { GroupLabel } from "./group-label.tsx";
import { Group } from "./group.tsx";

test("updates the group name when a label changes or unmounts", async () => {
  const container = document.createElement("div");
  const [id, setId] = createSignal<string>();
  const [visible, setVisible] = createSignal(true);
  const [name, setName] = createSignal<string>();
  const dispose = render(
    () => (
      <Group
        aria-label={name()}
        wrapInstance={(element) => <main>{element()}</main>}
      >
        {visible() && <GroupLabel id={id()}>Playback</GroupLabel>}
      </Group>
    ),
    container,
  );
  onTestFinished(dispose);

  const group = container.querySelector('[role="group"]')!;
  const label = group.querySelector('[aria-hidden="true"]')!;
  expect(label.id).toBeTruthy();
  const labelledBy = () => group.getAttribute("aria-labelledby");
  await expect.poll(labelledBy).toBe(label.id);
  setId("playback");
  await expect.poll(labelledBy).toBe("playback");
  expect(label.id).toBe("playback");
  setName("Audio");
  await expect.poll(labelledBy).toBeNull();
  setName(undefined);
  await expect.poll(labelledBy).toBe("playback");
  setVisible(false);
  await expect.poll(labelledBy).toBeNull();
});
