import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <div class="wrapper">
      <Ariakit.TabProvider>
        <Ariakit.TabList class="tab-list" aria-label="Page">
          <Ariakit.Tab class="tab">Documentation</Ariakit.Tab>
          <Ariakit.Tab class="tab">Reference</Ariakit.Tab>
        </Ariakit.TabList>
        <div class="panels">
          <Ariakit.TabPanel>
            <Ariakit.TabProvider>
              <Ariakit.TabList class="tab-list" aria-label="Get started">
                <Ariakit.Tab class="tab">npm</Ariakit.Tab>
                <Ariakit.Tab class="tab">yarn</Ariakit.Tab>
                <Ariakit.Tab class="tab">pnpm</Ariakit.Tab>
              </Ariakit.TabList>
              <Ariakit.TabPanel unmountOnHide>
                <pre>
                  <code>{`npm install @ariakit/solid`}</code>
                </pre>
              </Ariakit.TabPanel>
              <Ariakit.TabPanel unmountOnHide>
                <pre>
                  <code>{`yarn add @ariakit/solid`}</code>
                </pre>
              </Ariakit.TabPanel>
              <Ariakit.TabPanel unmountOnHide>
                <pre>
                  <code>{`pnpm add @ariakit/solid`}</code>
                </pre>
              </Ariakit.TabPanel>
            </Ariakit.TabProvider>
          </Ariakit.TabPanel>
          <Ariakit.TabPanel>
            <Ariakit.TabProvider>
              <Ariakit.TabList class="tab-list" aria-label="Code example">
                <Ariakit.Tab class="tab">index.js</Ariakit.Tab>
                <Ariakit.Tab class="tab">index.css</Ariakit.Tab>
              </Ariakit.TabList>
              <Ariakit.TabPanel unmountOnHide>
                <pre>
                  <code>{`import * as Ariakit from "@ariakit/solid";`}</code>
                </pre>
              </Ariakit.TabPanel>
              <Ariakit.TabPanel unmountOnHide>
                <pre>
                  <code>{`.button { color: red }`}</code>
                </pre>
              </Ariakit.TabPanel>
            </Ariakit.TabProvider>
          </Ariakit.TabPanel>
        </div>
      </Ariakit.TabProvider>
    </div>
  );
}
