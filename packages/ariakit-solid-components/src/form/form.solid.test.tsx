import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, expectTypeOf, onTestFinished, test, vi } from "vitest";
import { useCollectionContext } from "../collection/collection-context.tsx";
import { FormCheckbox } from "./form-checkbox.tsx";
import { useFormContext } from "./form-context.tsx";
import { FormControl } from "./form-control.tsx";
import { FormDescription } from "./form-description.tsx";
import { FormError } from "./form-error.tsx";
import { FormGroupLabel } from "./form-group-label.tsx";
import { FormInput } from "./form-input.tsx";
import { FormLabel } from "./form-label.tsx";
import { FormProvider } from "./form-provider.tsx";
import { FormPush } from "./form-push.tsx";
import { FormRadioGroup } from "./form-radio-group.tsx";
import { FormRadio } from "./form-radio.tsx";
import { FormRemove } from "./form-remove.tsx";
import { FormReset } from "./form-reset.tsx";
import {
  createFormStore,
  useFormStore,
  useFormSubmit,
  useFormValidate,
  useFormValue,
} from "./form-store.ts";
import type { FormStore } from "./form-store.ts";
import { FormSubmit } from "./form-submit.tsx";
import { Form } from "./form.tsx";

function mount(content: () => JSX.Element) {
  const root = document.body.appendChild(document.createElement("div"));
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  return root;
}

function edit(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(
    new InputEvent("input", { bubbles: true, cancelable: true }),
  );
  flush();
}

test("shares a store and associates labels, help and touched errors", async () => {
  let form!: FormStore;
  function Field() {
    form = useFormContext()!;
    expect(useCollectionContext()).toBe(form);
    return (
      <>
        <FormLabel name="user.email">Email</FormLabel>
        <FormInput name="user.email" required aria-describedby="extra" />
        <FormDescription name="user.email" id="help">
          Work address
        </FormDescription>
        <FormError name="user.email" id="error" />
      </>
    );
  }
  const root = mount(() => (
    <FormProvider defaultValues={{ user: { email: "" } }}>
      <Form>
        <Field />
        <FormReset>Reset</FormReset>
      </Form>
    </FormProvider>
  ));
  const input = root.querySelector("input")!;
  const label = root.querySelector("label")!;
  const alert = root.querySelector('[role="alert"]')!;
  await expect.poll(() => label.control).toBe(input);
  expect(input.getAttribute("aria-labelledby")).toBe(label.id);
  expect(input.getAttribute("aria-describedby")).toBe("error help extra");
  expect(input.form?.noValidate).toBe(true);
  await form.validate();
  expect(alert.textContent).toBe("");
  input.focus();
  input.blur();
  await expect.poll(() => alert.textContent).toBe(input.validationMessage);
  expect(input.getAttribute("aria-invalid")).toBe("true");
  edit(input, "hello");
  await expect.poll(() => alert.textContent).toBe("");
  expect(form.getValue("user.email")).toBe("hello");
  root.querySelector("button")!.click();
  flush();
  expect(input.value).toBe("");
  expect(form.getFieldTouched("user.email")).toBe(false);
});

test("tracks nested names and restores controlled edits that were declined", () => {
  const [key, setKey] = createSignal("user.first");
  const [values, setValues] = createSignal({
    user: { first: "Ada", last: "Lovelace" },
  });
  const changed = vi.fn();
  const root = mount(() => {
    const form = useFormStore({
      get values() {
        return values();
      },
      setValues: changed,
    });
    expectTypeOf(form.getState().values.user.first).toEqualTypeOf<string>();
    const value = useFormValue<string>(form, key);
    const first = form.useValue<string>(form.names.user.first);
    return (
      <Form store={form}>
        <FormInput name={key()} />
        <output>
          {value()}/{first()}
        </output>
      </Form>
    );
  });
  const input = root.querySelector("input")!;
  edit(input, "Grace");
  expect(changed).toHaveBeenCalledWith({
    user: { first: "Grace", last: "Lovelace" },
  });
  expect(input.value).toBe("Ada");
  setKey("user.last");
  setValues({ user: { first: "Grace", last: "Hopper" } });
  flush();
  expect(root.querySelector("output")!.textContent).toBe("Hopper/Grace");
  expect(input.value).toBe("Hopper");
  expect(input.name).toBe("user.last");
});

test("validates before submitting, focuses a rejected field mounted later and resets on success", async () => {
  const [visible, show] = createSignal(false);
  const submitted = vi.fn();
  let form!: FormStore;
  const root = mount(() => {
    const store = createFormStore({ defaultValues: { phone: "" } });
    form = store;
    useFormValidate(store, ({ values }) => {
      if (!values.phone) store.setError(store.names.phone, "Required");
    });
    store.useSubmit(({ values }) => {
      expectTypeOf(values.phone).toEqualTypeOf<string>();
      submitted(values.phone);
    });
    return (
      <Form store={form}>
        {visible() && <FormInput name="phone" />}
        <FormSubmit>Save</FormSubmit>
        <FormReset>Reset</FormReset>
      </Form>
    );
  });
  const submit = root.querySelector("button")!;
  submit.click();
  flush();
  expect(submit.getAttribute("aria-disabled")).toBe("true");
  expect(root.querySelectorAll("button")[1]!.disabled).toBe(true);
  await expect.poll(() => form.getState().submitFailed).toBe(1);
  expect(submitted).not.toHaveBeenCalled();
  show(true);
  flush();
  const input = root.querySelector("input")!;
  await expect.poll(() => document.activeElement).toBe(input);
  edit(input, "123");
  submit.click();
  await expect.poll(() => submitted.mock.calls).toEqual([["123"]]);
  await expect.poll(() => input.value).toBe("");
});

test("keeps checkbox members and radio values in sync through reset", async () => {
  let form!: FormStore;
  const root = mount(() => {
    form = createFormStore({
      defaultValues: { ok: false, options: ["a"], color: 1 },
    });
    return (
      <Form store={form}>
        <FormCheckbox name="ok" />
        <FormCheckbox name="options" value="a" />
        <FormCheckbox name="options" value="b" />
        <FormRadioGroup>
          <FormGroupLabel id="colors">Colors</FormGroupLabel>
          <FormRadio name="color" value={1} />
          <FormRadio name="color" value={2} />
        </FormRadioGroup>
        <FormReset>Reset</FormReset>
      </Form>
    );
  });
  const inputs = Array.from(root.querySelectorAll("input"));
  const checked = () => inputs.map((node) => node.checked);
  const initial = [false, true, false, true, false];
  await expect.poll(() => form.getState().items.length).toBe(5);
  expect(
    root.querySelector('[role="radiogroup"]')!.getAttribute("aria-labelledby"),
  ).toBe("colors");
  expect(checked()).toEqual(initial);
  for (const index of [0, 2, 1, 4]) {
    inputs[index]!.click();
    flush();
  }
  expect(form.getState().values).toEqual({
    ok: true,
    options: ["b"],
    color: 2,
  });
  expect(checked()).toEqual([true, false, true, false, true]);
  root.querySelector("button")!.click();
  flush();
  expect(checked()).toEqual(initial);
});

test("push waits for registration and remove returns focus to the add button", async () => {
  const root = mount(() => {
    const form = createFormStore({ defaultValues: { "c++": [] as string[] } });
    const values = form.useValue<Array<string | null>>("c++");
    return (
      <Form store={form}>
        {values()[0] != null && (
          <>
            <FormInput name="c++.0" />
            <FormRemove name="c++" index={0}>
              Remove
            </FormRemove>
          </>
        )}
        <FormPush name="c++" value="A">
          Add
        </FormPush>
      </Form>
    );
  });
  const add = root.querySelector("button")!;
  expect(add.type).toBe("button");
  add.click();
  await expect.poll(() => document.activeElement?.localName).toBe("input");
  expect(root.querySelector("input")!.value).toBe("A");
  root.querySelector("button")!.click();
  flush();
  expect(document.activeElement).toBe(add);
  expect(root.querySelector("input")).toBeNull();
});

test("runs native validation and explicitly ordered callbacks after lazy mounts", async () => {
  let form!: FormStore;
  const events: string[] = [];
  const [visible, show] = createSignal(false);
  function Field() {
    form.useValidate(() => {
      events.push(form.getError("name") ? "native" : "missing");
    });
    form.useValidate(() => {
      events.push("field");
    });
    form.useSubmit(() => {
      events.push("field submit");
    });
    return <FormInput name="name" required />;
  }
  function InnerForm() {
    form.useValidate(
      () => {
        events.push("inner");
      },
      { order: 1 },
    );
    form.useSubmit(
      () => {
        events.push("inner submit");
      },
      { order: 1 },
    );
    return (
      <Form store={form} validateOnChange={false}>
        {visible() && <Field />}
      </Form>
    );
  }
  const root = mount(() => {
    form = createFormStore({ defaultValues: { name: "" } });
    useFormValidate(
      form,
      () => {
        events.push("form");
      },
      { order: 2 },
    );
    useFormSubmit(
      form,
      () => {
        events.push("form submit");
      },
      { order: 2 },
    );
    return <InnerForm />;
  });
  show(true);
  await expect.poll(() => form.getState().items.length).toBe(1);
  await form.validate();
  expect(events).toEqual(["native", "field", "inner", "form"]);
  edit(root.querySelector("input")!, "Ada");
  events.length = 0;
  await form.submit();
  expect(events.slice(-3)).toEqual([
    "field submit",
    "inner submit",
    "form submit",
  ]);
  show(false);
  flush();
  events.length = 0;
  await form.submit();
  expect(events).toEqual(["inner", "form", "inner submit", "form submit"]);
});

test("a custom field label focuses its combobox without opening it", async () => {
  const clicked = vi.fn();
  const root = mount(() => {
    const store = createFormStore({ defaultValues: { fruit: "" } });
    return (
      <Form store={store}>
        <FormLabel name="fruit">Fruit</FormLabel>
        <FormControl<"button">
          name="fruit"
          role="combobox"
          onClick={clicked}
          render={(props) => <button {...props} type="button" />}
        />
      </Form>
    );
  });
  const button = root.querySelector("button")!;
  await expect
    .poll(() => root.querySelector("span")?.textContent)
    .toBe("Fruit");
  const label = root.querySelector("span")!;
  await expect
    .poll(() => button.getAttribute("aria-labelledby"))
    .toBe(label.id);
  label.click();
  await expect.poll(() => document.activeElement).toBe(button);
  expect(clicked).not.toHaveBeenCalled();
});

test("respects cancelled events and resets on unmount", async () => {
  const [visible, show] = createSignal(true);
  let form!: FormStore;
  const validate = vi.fn();
  const root = mount(() => {
    form = createFormStore({ defaultValues: { code: "ABC" } });
    form.useValidate(validate);
    return (
      <>
        {visible() && (
          <Form
            store={form}
            validateOnChange={false}
            resetOnUnmount
            onSubmit={(event) => event.preventDefault()}
            onReset={(event) => event.preventDefault()}
          >
            <FormInput
              name="code"
              onInput={(event) => event.preventDefault()}
              onBlur={(event) => event.preventDefault()}
            />
            <FormReset>Reset</FormReset>
            <FormSubmit>Send</FormSubmit>
          </Form>
        )}
      </>
    );
  });
  const input = root.querySelector("input")!;
  await expect.poll(() => form.getState().items.length).toBe(1);
  input.focus();
  edit(input, "xyz");
  expect(input.value).toBe("ABC");
  input.blur();
  expect(form.getFieldTouched("code")).toBe(false);
  form.setValue("code", "123");
  flush();
  root.querySelectorAll("button").forEach((button) => button.click());
  flush();
  expect(form.getValue("code")).toBe("123");
  expect(validate).not.toHaveBeenCalled();
  show(false);
  flush();
  expect(form.getValue("code")).toBe("ABC");
});

test("focuses the first invalid control in document order only for user submissions", async () => {
  let form!: FormStore;
  const root = mount(() => {
    form = createFormStore({
      defaultValues: { city: "", company: "" },
      defaultItems: [
        { id: "city", name: "city", type: "field" },
        { id: "company", name: "company", type: "field" },
      ],
    });
    return (
      <Form store={form}>
        <FormInput id="company" name="company" required />
        <FormInput id="city" name="city" required />
        <FormSubmit>Save</FormSubmit>
      </Form>
    );
  });
  await form.submit();
  flush();
  expect(document.activeElement).not.toBe(root.querySelector("input"));
  root.querySelector("button")!.click();
  await expect
    .poll(() => document.activeElement)
    .toBe(root.querySelector("input"));
});

test("declined checkbox and radio edits restore the full group", () => {
  const changed = vi.fn();
  const root = mount(() => {
    const store = createFormStore({
      values: { sides: ["salad"], color: "red" },
      setValues: changed,
    });
    return (
      <Form store={store}>
        <FormCheckbox name="sides" value="salad" />
        <FormCheckbox name="sides" value="fries" />
        <FormRadioGroup>
          <FormRadio name="color" value="red" />
          <FormRadio name="color" value="blue" />
        </FormRadioGroup>
      </Form>
    );
  });
  const inputs = Array.from(root.querySelectorAll("input"));
  inputs[1]!.click();
  flush();
  inputs[3]!.click();
  flush();
  expect(changed.mock.calls).toEqual([
    [{ sides: ["salad", "fries"], color: "red" }],
    [{ sides: ["salad"], color: "blue" }],
  ]);
  expect(inputs.map((input) => input.checked)).toEqual([
    true,
    false,
    true,
    false,
  ]);
});
