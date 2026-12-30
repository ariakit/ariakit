import * as Ariakit from "@ariakit/solid";
import startCase from "lodash-es/startCase.js";
import { createSignal } from "solid-js";
import "./style.css";

function renderValue(email: string) {
  const [username = ""] = email.split("@");
  const name = startCase(username.replace(/[._]/g, " "));
  const image = `https://i.pravatar.cc/120?u=${email}`;
  return (
    <>
      <img src={image} alt="" aria-hidden="true" class="photo" />
      <div class="value">
        <div class="name">{name}</div>
        <div class="email">{email}</div>
      </div>
    </>
  );
}

const accounts = [
  "harry.poe@example.com",
  "jane.doe@example.com",
  "john.doe@example.com",
  "sonia.poe@example.com",
];

export default function Example() {
  const [value, setValue] = createSignal("john.doe@example.com");
  return (
    <div class="wrapper">
      <Ariakit.ComboboxProvider
        selectOnMove
        selectedValue={value()}
        setSelectedValue={setValue}
      >
        <Ariakit.ComboboxSelectLabel>Account</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect class="button">
          {renderValue(value())}
          <Ariakit.ComboboxSelectArrow />
        </Ariakit.ComboboxSelect>
        <Ariakit.ComboboxPopover gutter={4} sameWidth class="popover">
          {accounts.map((email) => (
            <Ariakit.ComboboxItem value={email} class="select-item">
              {renderValue(email)}
            </Ariakit.ComboboxItem>
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </div>
  );
}
