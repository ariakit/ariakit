import { dynamicComponent, createSignal } from "solid-js";
import { legacyPublicSelectCases } from "./public-cases/cases.solid.tsx";

const cases = {
  ...legacyPublicSelectCases,
};

type CaseName = keyof typeof cases;

export default function Example() {
  const [caseName, setCaseName] = createSignal<CaseName>("public-select");
  const Case = dynamicComponent(() => cases[caseName()]);
  return (
    <>
      <nav aria-label="Legacy Select cases">
        {Object.keys(cases).map((name) => (
          <button type="button" onClick={() => setCaseName(name as CaseName)}>
            Show {name}
          </button>
        ))}
      </nav>
      <section aria-label={caseName()}>
        <Case />
      </section>
    </>
  );
}
