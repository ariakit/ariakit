import * as Dialog from "./dialog.solid.tsx";
import "./style.css";

export default function Example() {
  return (
    <Dialog.Root>
      <Dialog.Trigger class="Button violet">Edit profile</Dialog.Trigger>
      <Dialog.Content
        class="DialogContent"
        backdrop={(props) => (
          <Dialog.Overlay {...props} class="DialogOverlay" />
        )}
      >
        <Dialog.Title class="DialogTitle">Edit profile</Dialog.Title>
        <Dialog.Description class="DialogDescription">
          Make changes to your profile here. Click save when you&apos;re done.
        </Dialog.Description>
        <fieldset class="Fieldset">
          <label class="Label" for="name">
            Name
          </label>
          <input class="Input" id="name" value="Pedro Duarte" />
        </fieldset>
        <fieldset class="Fieldset">
          <label class="Label" for="username">
            Username
          </label>
          <input class="Input" id="username" value="@peduarte" />
        </fieldset>
        <div
          style={{
            display: "flex",
            "margin-top": "25px",
            "justify-content": "flex-end",
          }}
        >
          <Dialog.Close class="Button green">Save changes</Dialog.Close>
        </div>
        <Dialog.Close class="IconButton" aria-label="Close">
          <svg
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            stroke-width={1.5}
            width={24}
            height={24}
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </Dialog.Close>
      </Dialog.Content>
    </Dialog.Root>
  );
}
