import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <div>
      <Ariakit.DialogProvider>
        <Ariakit.DialogDisclosure
          render={(props) => (
            <Ariakit.Button
              onClick={undefined}
              {...props}
              disabled={!!props.disabled}
            >
              Open dialog
            </Ariakit.Button>
          )}
        />
        <Ariakit.Dialog unmountOnHide>
          <Ariakit.DialogHeading>Success</Ariakit.DialogHeading>
          <p>Dialog is open</p>
          <Ariakit.DialogDismiss>Close</Ariakit.DialogDismiss>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>
      <Ariakit.Button<"a">
        class="base"
        render={(props) => <a class={undefined} {...props} />}
      >
        Check className
      </Ariakit.Button>
    </div>
  );
}
