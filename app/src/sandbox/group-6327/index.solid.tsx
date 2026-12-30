import { Group, GroupLabel } from "@ariakit/solid";

export default function Example() {
  return (
    <div>
      <Group aria-label="Audio playback settings">
        <GroupLabel>Playback</GroupLabel>
      </Group>
      <div id="explicit-group-label">Explicit playback settings</div>
      <Group
        aria-label="Audio playback settings"
        aria-labelledby="explicit-group-label"
      >
        <GroupLabel>Playback</GroupLabel>
      </Group>
    </div>
  );
}
