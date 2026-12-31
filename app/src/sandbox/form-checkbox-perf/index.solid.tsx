import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

const resourceCount = 50;
const actions = ["Create", "Read", "Update", "Delete", "Share", "Export"];

function RoleForm() {
  const form = ak.createFormStore({
    defaultValues: { permissions: [] as string[] },
  });

  return (
    <ak.Form store={form} aria-label="Role" class="grid gap-2">
      {Array.from({ length: resourceCount }, (_, index) => {
        const resource = `resource ${index + 1}`;

        return (
          <ak.FormGroup class="flex gap-4">
            <ak.FormGroupLabel>{resource}</ak.FormGroupLabel>
            {actions.map((action) => (
              <label class="flex gap-2">
                <ak.FormCheckbox
                  name={form.names.permissions}
                  value={`${action} ${resource}`}
                  aria-label={`${action} ${resource}`}
                  {...styles(checkbox)}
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
  const [open, setOpen] = createSignal(false);

  return (
    <div class="grid gap-4">
      <ak.Button onClick={() => setOpen(true)} {...styles(button)}>
        Edit role
      </ak.Button>
      {open() && <RoleForm />}
    </div>
  );
}
