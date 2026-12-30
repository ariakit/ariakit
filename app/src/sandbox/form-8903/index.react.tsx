import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { useState } from "react";

interface PendingRemoval {
  index: number;
  tag: string;
}

export default function Example() {
  const form = ak.useFormStore({ defaultValues: { tags: ["A", "B"] } });
  const tags = ak.useStoreState(form, (state) => state.values.tags);
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval>();

  const confirmRemoval = ({ index }: PendingRemoval) => {
    form.removeValue(form.names.tags, index);
    setPendingRemoval(undefined);
  };

  return (
    <ak.Form store={form} aria-label="Edit tags" className="grid gap-4">
      <ul className="grid gap-2">
        {tags.map((tag, index) => {
          // Removed tags stay in the array as null.
          if (tag == null) return null;
          return (
            <li key={index} className="flex items-center gap-2">
              {tag}
              <ak.Button
                {...button.jsx({ $lightnessPush: true })}
                onClick={() => setPendingRemoval({ index, tag })}
              >
                Remove {tag}
              </ak.Button>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2">
        <ak.Button
          {...button.jsx({ $lightnessPush: true })}
          onClick={() => form.pushValue(form.names.tags, "C")}
        >
          Add C
        </ak.Button>
        <ak.FormReset {...button.jsx({ $lightnessPush: true })}>
          Reset form
        </ak.FormReset>
        {pendingRemoval && (
          <ak.Button
            {...button.jsx({ $lightnessPush: true })}
            onClick={() => confirmRemoval(pendingRemoval)}
          >
            Confirm removal
          </ak.Button>
        )}
      </div>
      <p>Tags: {JSON.stringify(tags)}</p>
    </ak.Form>
  );
}
