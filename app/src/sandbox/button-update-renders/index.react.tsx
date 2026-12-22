import * as Ariakit from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { Profiler, useCallback, useRef, useState } from "react";

const files = ["Report", "Invoice", "Contract"];

export default function Example() {
  const [selected, setSelected] = useState(false);
  const updatesRef = useRef<HTMLOutputElement>(null);
  const countRef = useRef(0);

  // Write to the element directly so that the count doesn't cause a render. The
  // production build of React doesn't call onRender, so the count stays at 0.
  const onRender = useCallback((_id: string, phase: string) => {
    if (phase === "mount") return;
    countRef.current += 1;
    if (!updatesRef.current) return;
    updatesRef.current.textContent = `${countRef.current}`;
  }, []);

  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <button type="button" onClick={() => setSelected(!selected)}>
        {selected ? "Clear selection" : "Select all"}
      </button>
      <Profiler id="files" onRender={onRender}>
        {files.map((file) => (
          <div key={file} className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              <Ariakit.Checkbox
                {...checkbox.jsx()}
                checked={selected}
                onChange={(event) => setSelected(event.target.checked)}
              />
              {file}
            </label>
            <Ariakit.Button {...button.jsx()} disabled={!selected}>
              Delete {file}
            </Ariakit.Button>
          </div>
        ))}
      </Profiler>
      <p>
        Renders after mount: <output ref={updatesRef}>0</output>
      </p>
    </div>
  );
}
