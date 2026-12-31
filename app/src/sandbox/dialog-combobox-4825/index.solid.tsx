import * as Ariakit from "@ariakit/solid";
import { createMemo, createSignal } from "solid-js";

const allItems = [
  "Apple",
  "Banana",
  "Blueberry",
  "Cherry",
  "Cranberry",
  "Grape",
  "Grapefruit",
  "Lemon",
  "Mango",
  "Orange",
  "Papaya",
  "Peach",
  "Pineapple",
  "Raspberry",
  "Strawberry",
  "Watermelon",
];

export default function Example() {
  const [open, setOpen] = createSignal(true);
  const [searchValue, setSearchValue] = createSignal("");
  const matches = createMemo(() => {
    if (!searchValue()) {
      return allItems;
    }

    return allItems.filter((item) =>
      item.toLowerCase().includes(searchValue().toLowerCase().trim()),
    );
  });

  const dialog = Ariakit.createDialogStore({
    get open() {
      return open();
    },
    setOpen,
  });

  return (
    <>
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open Command Menu
      </Ariakit.Button>
      <Ariakit.Dialog store={dialog} unmountOnHide>
        <Ariakit.ComboboxProvider
          disclosure={dialog}
          focusLoop={false}
          compositeElementInFocusOrder={false}
          resetValueOnHide
          setValue={setSearchValue}
        >
          <Ariakit.Combobox
            autoSelect="always"
            placeholder="Search for fruits..."
            style={{ width: "50px" }}
          />
          <Ariakit.ComboboxList>
            {matches().map((item) => (
              <Ariakit.ComboboxItem value={item}>{item}</Ariakit.ComboboxItem>
            ))}
            {!matches().length && <div>No results found</div>}
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxProvider>
      </Ariakit.Dialog>
    </>
  );
}
