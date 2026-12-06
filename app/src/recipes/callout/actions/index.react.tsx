import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";
import { useState } from "react";

export default function Example() {
  const [reminded, setReminded] = useState(false);
  return (
    <div className="grid w-120 max-w-full gap-3">
      <Callout type="important">
        <CalloutTitle>Your trial ends in 3 days</CalloutTitle>
        <p>Add a payment method to keep your projects and their history.</p>
        <div className="flex flex-wrap gap-2">
          <Button $layer="brand" $kind="bevel">
            Add payment method
          </Button>
          <Button onClick={() => setReminded(true)}>Remind me tomorrow</Button>
        </div>
      </Callout>
      <p role="status">{reminded && "We'll remind you tomorrow."}</p>
    </div>
  );
}
