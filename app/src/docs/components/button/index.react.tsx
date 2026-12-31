import { Button } from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { useState } from "react";

export default function Example() {
  const [following, setFollowing] = useState(false);
  return (
    <Button
      onClick={() => setFollowing(!following)}
      {...button.jsx({ $layer: "brand", className: "min-w-26" })}
    >
      {following ? "Unfollow" : "Follow"}
    </Button>
  );
}
