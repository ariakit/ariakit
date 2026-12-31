import * as Ariakit from "@ariakit/solid";
import "./style.css";

const items = Array.from({ length: 3000 }, (_, index) => ({
  id: `item-${index + 1}`,
  title: `Item ${index + 1}`,
}));

const fields = [
  "Name",
  "Email",
  "Username",
  "Company",
  "Role",
  "Location",
  "Website",
  "Bio",
];

export default function Example() {
  const dialog = Ariakit.createDialogStore();
  return (
    <div class="root">
      <Ariakit.Button class="button" onClick={dialog.show}>
        Open dialog
      </Ariakit.Button>
      <ul class="grid">
        {items.map((item) => (
          <li class="card">
            <h2 class="card-title">{item.title}</h2>
            <p>Description for {item.title}</p>
            <Ariakit.Button class="button">Action</Ariakit.Button>
          </li>
        ))}
      </ul>
      <Ariakit.Dialog
        class="dialog"
        store={dialog}
        unmountOnHide
        backdrop={(props) => <div {...props} class="backdrop" />}
      >
        <Ariakit.DialogHeading class="heading">Settings</Ariakit.DialogHeading>
        <Ariakit.DialogDescription>
          Update your profile information.
        </Ariakit.DialogDescription>
        <form class="form">
          {fields.map((field) => (
            <label class="field">
              {field}
              <input class="input" name={field.toLowerCase()} />
            </label>
          ))}
          <div class="actions">
            <Ariakit.DialogDismiss class="button">Cancel</Ariakit.DialogDismiss>
            <Ariakit.Button class="button">Save</Ariakit.Button>
          </div>
        </form>
      </Ariakit.Dialog>
    </div>
  );
}
