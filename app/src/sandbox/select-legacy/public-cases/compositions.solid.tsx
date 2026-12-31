import * as Ariakit from "@ariakit/solid";
import { createMemo, For, createSignal, omit } from "solid-js";
import { fruits } from "./shared.solid.tsx";

export function LegacyPublicSelectMenuDefaultOpenCase() {
  const [showFilter, setShowFilter] = createSignal(false);

  return (
    <>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>
          Filters ({showFilter() ? "1" : "0"})
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem onClick={() => setShowFilter(true)}>
            Language
          </Ariakit.MenuItem>
          <Ariakit.MenuItem onClick={() => setShowFilter(false)}>
            Clear all
          </Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      {showFilter() && (
        <Ariakit.SelectProvider defaultValue="" defaultOpen>
          <Ariakit.SelectLabel>Language filter</Ariakit.SelectLabel>
          <Ariakit.Select>
            <Ariakit.SelectValue fallback="Choose one" />
          </Ariakit.Select>
          <Ariakit.SelectPopover gutter={4}>
            <Ariakit.SelectItem value="English" />
            <Ariakit.SelectItem value="French" />
            <Ariakit.SelectItem value="German" />
          </Ariakit.SelectPopover>
        </Ariakit.SelectProvider>
      )}
    </>
  );
}

const alignments = ["Align Left", "Align Center", "Align Right"] as const;

export function LegacyPublicToolbarSelectCase() {
  const [value, setValue] = createSignal<string>("Align Left");

  return (
    <Ariakit.Toolbar>
      <Ariakit.ToolbarItem>Bold</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem>Italic</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem>Underline</Ariakit.ToolbarItem>
      <Ariakit.ToolbarSeparator />
      <Ariakit.SelectProvider value={value()} setValue={setValue}>
        <Ariakit.Select
          aria-label="Legacy text alignment"
          render={(props) => (
            <Ariakit.ToolbarItem
              {...props}
              disabled={props.disabled === "" || props.disabled}
            />
          )}
        >
          {value()}
          <Ariakit.SelectArrow />
        </Ariakit.Select>
        <Ariakit.SelectPopover gutter={4}>
          {alignments.map((alignment) => (
            <Ariakit.SelectItem value={alignment} />
          ))}
        </Ariakit.SelectPopover>
      </Ariakit.SelectProvider>
    </Ariakit.Toolbar>
  );
}

interface LegacyFormSelectProps {
  name: Ariakit.FormControlProps["name"];
}

function LegacyFormSelect({ name }: LegacyFormSelectProps) {
  const form = Ariakit.useFormContext();
  if (!form) {
    throw new Error("LegacyFormSelect must be used within a Form");
  }

  const value = Ariakit.useFormValue<string>(form, name);
  const select = Ariakit.createSelectStore({
    get value() {
      return value();
    },
    setValue: (nextValue) => form.setValue(name, nextValue),
  });

  const selectValue = Ariakit.useStoreState(select, "value");

  return (
    <>
      <Ariakit.Role.button
        render={(button) => (
          <Ariakit.FormControl<"button">
            {...button}
            name={name}
            render={(field) => (
              <Ariakit.Select
                {...omit(field, "form", "disabled", "name")}
                name={String(name)}
                store={select}
              >
                {selectValue() || "Select an item"}
                <Ariakit.SelectArrow />
              </Ariakit.Select>
            )}
          />
        )}
      />
      <Ariakit.SelectPopover store={select} modal sameWidth gutter={4}>
        <Ariakit.SelectItem value="" />
        <Ariakit.SelectItem value="Apple" />
        <Ariakit.SelectItem value="Banana" />
        <Ariakit.SelectItem value="Orange" />
      </Ariakit.SelectPopover>
    </>
  );
}

export function LegacyPublicFormSelectCase() {
  const form = Ariakit.createFormStore({
    defaultValues: { name: "", fruit: "" },
  });
  Ariakit.useFormSubmit(form, () => {
    window.alert(JSON.stringify(form.getState().values));
  });

  return (
    <Ariakit.Form store={form}>
      <Ariakit.FormLabel name={form.names.name}>Legacy name</Ariakit.FormLabel>
      <Ariakit.FormInput
        name={form.names.name}
        required
        placeholder="John Doe"
      />
      <Ariakit.FormLabel name={form.names.fruit}>
        Legacy favorite fruit
      </Ariakit.FormLabel>
      <LegacyFormSelect name={form.names.fruit} />
      <Ariakit.FormError name={form.names.fruit} />
      <Ariakit.FormSubmit>Submit legacy custom form</Ariakit.FormSubmit>
    </Ariakit.Form>
  );
}

interface MultipleComboboxItemsProps {
  matches: readonly string[];
  select?: Ariakit.SelectStore;
}

function MultipleComboboxItems(props: MultipleComboboxItemsProps) {
  return (
    <>
      <For each={props.matches}>
        {(value) => (
          <Ariakit.SelectItem
            store={props.select}
            value={value}
            render={(props) => <Ariakit.ComboboxItem {...props} />}
          >
            <Ariakit.SelectItemCheck />
            {value}
          </Ariakit.SelectItem>
        )}
      </For>
    </>
  );
}

export function LegacyPublicComboboxMultipleSelectCase() {
  const [searchValue, setSearchValue] = createSignal("");
  const [values, setValues] = createSignal<string[]>(["Apple"]);
  const matches = createMemo(() =>
    fruits.filter((fruit) =>
      fruit.toLowerCase().includes(searchValue().toLowerCase()),
    ),
  );

  return (
    <Ariakit.ComboboxProvider
      value={searchValue()}
      setValue={setSearchValue}
      resetValueOnHide
    >
      <Ariakit.SelectProvider value={values()} setValue={setValues}>
        <Ariakit.ComboboxLabel>
          Provider multiple legacy fruits
        </Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover
          render={(props) => <Ariakit.SelectList {...props} />}
        >
          <MultipleComboboxItems matches={matches()} />
        </Ariakit.ComboboxPopover>
      </Ariakit.SelectProvider>
    </Ariakit.ComboboxProvider>
  );
}

export function LegacyPublicComboboxMultipleStoreCase() {
  const combobox = Ariakit.createComboboxStore({
    resetValueOnHide: true,
  });
  const select = Ariakit.createSelectStore({
    combobox,
    defaultValue: ["Apple"],
  });
  const searchValue = Ariakit.useStoreState(combobox, "value");

  const matches = createMemo(() =>
    fruits.filter((fruit) =>
      fruit.toLowerCase().includes(searchValue().toLowerCase()),
    ),
  );

  return (
    <>
      <Ariakit.ComboboxLabel store={combobox}>
        Store multiple legacy fruits
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox store={combobox} />
      <Ariakit.ComboboxPopover
        store={combobox}
        render={(props) => <Ariakit.SelectList {...props} store={select} />}
      >
        <MultipleComboboxItems matches={matches()} select={select} />
      </Ariakit.ComboboxPopover>
    </>
  );
}
