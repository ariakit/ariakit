import {
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectArrow,
  ComboboxSelectedValue,
  Form,
  FormControl,
  FormError,
  FormLabel,
  FormSubmit,
  useFormStore,
  useFormValue,
} from "@ariakit/react";
import { InputField } from "@ariakit/ui/components/input.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import {
  comboboxItem,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";
import { inputErrorText, inputLabel } from "@ariakit/ui/styles/input";

export default function Example() {
  const form = useFormStore({ defaultValues: { fruit: "" } });
  const fruit = useFormValue(form, form.names.fruit);
  return (
    <Form
      store={form}
      aria-label="Fruit survey"
      className="grid grid-cols-[minmax(0,20rem)] gap-4"
    >
      <ComboboxProvider
        selectedValue={fruit}
        setSelectedValue={(value) => form.setValue(form.names.fruit, value)}
      >
        <InputField>
          <FormLabel name={form.names.fruit} {...inputLabel.jsx()}>
            Favorite fruit
          </FormLabel>
          <FormControl
            name={form.names.fruit}
            required
            touchOnBlur={false}
            render={
              <ComboboxSelect>
                <ComboboxSelectedValue fallback="Select a fruit" />
                <ComboboxSelectArrow />
              </ComboboxSelect>
            }
            {...comboboxSelect.jsx({
              $kind: "field",
              className: "items-center justify-between",
            })}
          />
          <FormError
            name={form.names.fruit}
            {...inputErrorText.jsx({ $text: "danger", $size: "sm" })}
          />
        </InputField>
        <ComboboxPopover
          aria-label="Favorite fruit"
          portal
          sameWidth
          gutter={8}
          shift="content"
          {...comboboxPopover.jsx()}
        >
          <ComboboxItem value="Apple" {...comboboxItem.jsx()} />
          <ComboboxItem value="Grape" {...comboboxItem.jsx()} />
          <ComboboxItem value="Orange" {...comboboxItem.jsx()} />
        </ComboboxPopover>
      </ComboboxProvider>
      <FormSubmit
        {...button.jsx({
          $layer: "brand",
          className: "min-w-20 justify-self-end",
        })}
      >
        Send
      </FormSubmit>
    </Form>
  );
}
