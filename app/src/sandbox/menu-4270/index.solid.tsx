import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

const devices = ["Desktop", "Tablet", "Mobile"];

export default function Example() {
  const [device, setDevice] = createSignal("Desktop");

  return (
    <div>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Preview</Ariakit.MenuButton>
        <Ariakit.Menu modal>
          {devices.map((item) => (
            <Ariakit.MenuItem onClick={() => setDevice(item)}>
              {item}
            </Ariakit.MenuItem>
          ))}
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <button>Publish</button>
      <p>Previewing on {device()}</p>
    </div>
  );
}
