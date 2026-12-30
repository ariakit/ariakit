import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { useState } from "react";

const resourceCount = 50;
const actions = ["Create", "Read", "Update", "Delete", "Share", "Export"];

function RoleForm() {
  const form = ak.useFormStore({
    defaultValues: { permissions: [] as string[] },
  });
  return (
    <ak.Form store={form} aria-label="Role" className="grid gap-2">
      {Array.from({ length: resourceCount }, (_, index) => {
        const resource = `resource ${index + 1}`;
        return (
          <ak.FormGroup key={resource} className="flex gap-4">
            <ak.FormGroupLabel>{resource}</ak.FormGroupLabel>
            {actions.map((action) => (
              <label key={action} className="flex gap-2">
                <ak.FormCheckbox
                  name={form.names.permissions}
                  value={`${action} ${resource}`}
                  aria-label={`${action} ${resource}`}
                  {...checkbox.jsx()}
                />
                {action}
              </label>
            ))}
          </ak.FormGroup>
        );
      })}
    </ak.Form>
  );
}

export default function Example() {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-4">
      <ak.Button onClick={() => setOpen(true)} {...button.jsx()}>
        Edit role
      </ak.Button>
      {open && <RoleForm />}
    </div>
  );
}
