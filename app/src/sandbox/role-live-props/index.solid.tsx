import { Role } from "@ariakit/solid";
import type { RoleProps } from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { createContext, createSignal, useContext } from "solid-js";
import { styles } from "../styles.solid.ts";

const Currency = createContext("USD");

function Price() {
  const currency = useContext(Currency);
  return <span>10 {currency}</span>;
}

const renderPrice: RoleProps["render"] = (props) => (
  <section role={props.role}>{props.children}</section>
);

export default function Example() {
  const [currency, setCurrency] = createSignal("USD");
  const [featured, setFeatured] = createSignal(false);
  const [editing, setEditing] = createSignal(false);
  const [message, setMessage] = createSignal("");
  const formats: Record<string, RoleProps["wrapInstance"]> = {
    EUR: (content) => <Currency value="EUR">{content()}</Currency>,
    GBP: (content) => <Currency value="GBP">{content()}</Currency>,
  };
  return (
    <div class="grid gap-3">
      <label>
        Currency
        <select onChange={(event) => setCurrency(event.currentTarget.value)}>
          <option>USD</option>
          <option>EUR</option>
          <option>GBP</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          onChange={(event) => setFeatured(event.currentTarget.checked)}
        />
        Feature price
      </label>
      <Role
        role="status"
        {...(featured() ? { render: renderPrice } : {})}
        {...(currency() === "USD" ? {} : { wrapInstance: formats[currency()] })}
      >
        <Price />
      </Role>
      <Role.input
        class="rounded border p-2"
        aria-label="Product"
        title={editing() ? undefined : "New product"}
        onClick={
          editing()
            ? () => setMessage("Editing product")
            : () => setMessage("New product")
        }
      />
      <Role.button {...styles(button)} onClick={() => setEditing(true)}>
        Edit product
      </Role.button>
      <p>{message()}</p>
    </div>
  );
}
