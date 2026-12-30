import { Role } from "@ariakit/solid";
import { createSignal } from "solid-js";

function parsePayload(revision: number): Record<string, unknown> {
  return JSON.parse(`{"__proto__":{"key":"payload-${revision}"}}`);
}

export default function Example() {
  const [revision, setRevision] = createSignal(0);
  return (
    <div>
      <Role.input
        {...parsePayload(revision())}
        aria-label="Profile name"
        render={(props) => <input aria-label={props["aria-label"]} />}
      />
      <button type="button" onClick={() => setRevision((value) => value + 1)}>
        Refresh payload
      </button>
    </div>
  );
}
