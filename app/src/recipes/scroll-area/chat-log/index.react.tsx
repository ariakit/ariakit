import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Input } from "@ariakit/ui/components/input.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import { ArrowDownIcon } from "lucide-react";
import { useRef, useState } from "react";

export default function Example() {
  const logRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");

  const scrollToEnd = () => {
    const log = logRef.current;
    log?.scrollTo({ top: log.scrollHeight });
    // The button hides once the log is at its end, so focus goes to the log.
    log?.focus({ preventScroll: true });
  };

  const addMessage = (message: Message) => {
    setMessages((current) => [...current, message]);
  };

  return (
    <Frame
      $lighten
      $border
      $rounded="xl"
      $p={3}
      $orientation="vertical"
      className="grid w-96 max-w-full gap-3"
    >
      <div className="group/chat relative grid">
        {/* The log follows new messages until the person scrolls away to read.
            The log role makes screen readers announce them. */}
        <Scroller
          ref={logRef}
          role="log"
          aria-label="Messages"
          $cover
          $p={3}
          $maxHeight="18rem"
          $scrollFade
          stickToEnd
          className="flex flex-col gap-2"
        >
          {messages.map((message, index) => (
            <Frame
              key={index}
              $layer={message.mine ? "brand" : true}
              $lightnessOffset={!message.mine}
              $rounded="lg"
              $p={2.5}
              className={
                message.mine
                  ? "max-w-[85%] self-end text-sm"
                  : "max-w-[85%] self-start text-sm"
              }
            >
              {message.text}
            </Frame>
          ))}
        </Scroller>
        {/* The log has data-at-end while it follows new messages, so the button
            shows only after the person scrolls away. */}
        <Button
          $kind="bevel"
          $size="sm"
          onClick={scrollToEnd}
          className="absolute bottom-2 justify-self-center group-has-data-at-end/chat:hidden"
        >
          <ButtonLabel>Jump to latest</ButtonLabel>
          <ButtonSlot>
            <ArrowDownIcon />
          </ButtonSlot>
        </Button>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const text = draft.trim();
          if (!text) return;
          setDraft("");
          addMessage({ text, mine: true });
          setTimeout(() => {
            addMessage({ text: "Thanks, I will take a look." });
          }, 1000);
        }}
      >
        <Input
          aria-label="Message"
          placeholder="Write a message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className="flex-1"
        />
        <Button type="submit" $kind="bevel" $layer="brand">
          Send
        </Button>
      </form>
    </Frame>
  );
}

interface Message {
  text: string;
  mine?: boolean;
}

const initialMessages: Message[] = [
  { text: "Hi, the new menu page is ready for a review." },
  { text: "Great. Does it work on small screens?", mine: true },
  { text: "Yes, the photos move below the text there." },
  { text: "Are the prices the ones from the spring list?", mine: true },
  { text: "They are. The two seasonal dishes have no price yet." },
  { text: "I can ask the kitchen today.", mine: true },
  { text: "Perfect. I will publish the page when I have them." },
];
