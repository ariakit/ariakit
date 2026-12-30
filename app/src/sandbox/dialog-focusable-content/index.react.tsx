import * as Ariakit from "@ariakit/react";
import * as React from "react";
import { Profiler, Suspense, useRef, useState } from "react";
import type { ComponentType, ReactNode } from "react";

const options = ["Copy", "Move", "Delete"];

interface ActivityProps {
  mode: "visible" | "hidden";
  children: ReactNode;
}

// React 18 doesn't have Activity.
const { Activity = ({ children }) => children } = {
  ...React,
} as { Activity?: ComponentType<ActivityProps> };

export function CommentButton() {
  return <Ariakit.Button autoFocus>Comment</Ariakit.Button>;
}

interface ServerDialogProps {
  nested?: boolean;
  Comment?: ComponentType;
}

// Open on load and without a portal, so it's in the HTML from the server.
export function ServerDialog({
  nested,
  Comment = CommentButton,
}: ServerDialogProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [showComment, setShowComment] = useState(true);
  const comments = (
    <Suspense fallback="Loading">
      <Activity mode={showComment ? "visible" : "hidden"}>
        <Comment />
      </Activity>
    </Suspense>
  );
  return (
    <Ariakit.Dialog
      open
      portal={false}
      modal={false}
      initialFocus={nameRef}
      aria-label="Server dialog"
    >
      <input ref={nameRef} aria-label="Name" />
      <label>
        <input
          type="checkbox"
          checked={showComment}
          onChange={(event) => setShowComment(event.target.checked)}
        />
        Show comment
      </label>
      {nested ? <div>{comments}</div> : comments}
    </Ariakit.Dialog>
  );
}

export default function Example() {
  const [confirming, setConfirming] = useState(false);
  const updatesRef = useRef<HTMLOutputElement>(null);
  const countRef = useRef(0);
  return (
    <div className="p-4">
      <Ariakit.DialogProvider>
        <Ariakit.DialogDisclosure>Open options</Ariakit.DialogDisclosure>
        <Ariakit.Dialog aria-label="Options" className="fixed inset-4 bg-white">
          <Profiler
            id="options"
            // Write to the element directly so that the count doesn't cause a
            // render. The production build of React doesn't call onRender, so
            // the count stays at 0.
            onRender={(_id, phase) => {
              if (phase === "mount") return;
              countRef.current += 1;
              if (!updatesRef.current) return;
              updatesRef.current.textContent = `${countRef.current}`;
            }}
          >
            {options.map((option) => (
              <Ariakit.Button key={option}>{option}</Ariakit.Button>
            ))}
          </Profiler>
          <Ariakit.Button onClick={() => setConfirming(true)}>
            Continue
          </Ariakit.Button>
          {confirming && <Ariakit.Button autoFocus>Confirm</Ariakit.Button>}
          <p>
            Renders after mount: <output ref={updatesRef}>0</output>
          </p>
        </Ariakit.Dialog>
      </Ariakit.DialogProvider>
    </div>
  );
}
