import {
  Button,
  ButtonContent,
  ButtonDescription,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowUpRight,
} from "@tabler/icons-react";

export default function Example() {
  return (
    <div className="@container/docs w-[42rem] max-w-full">
      <HeadingLevel level={3}>
        <article className="grid gap-8">
          <Prose>
            <Heading $level={2}>Webhooks</Heading>
            <p>
              A webhook sends a request to your server when something happens,
              such as a new order. Your app reacts at once, and doesn’t have to
              ask again and again.
            </p>
          </Prose>
          <div className="flex flex-wrap items-center gap-2">
            <Button render={<a href="#dashboard" />} $layer="brand">
              <ButtonLabel>Open dashboard</ButtonLabel>
              <ButtonSlot aria-hidden className="rtl:-scale-x-100">
                <IconArrowUpRight />
              </ButtonSlot>
            </Button>
            <Button render={<a href="#api-reference" />} $lightnessPush>
              API reference
            </Button>
          </div>
          <HeadingLevel>
            <section className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <Heading $level={3}>Examples</Heading>
                {/* The link has no surface, so its arrow ends where the text
                    ends. */}
                <Button
                  render={<a href="#examples" />}
                  className="ms-auto -me-2.5"
                >
                  <ButtonLabel>All examples</ButtonLabel>
                  <ButtonSlot aria-hidden className="rtl:-scale-x-100">
                    <IconArrowRight />
                  </ButtonSlot>
                </Button>
              </div>
              <Prose>
                <p>
                  Each example is a small server that you can copy. Check where
                  a request comes from, try a failed one again, or post new
                  orders to a chat.
                </p>
              </Prose>
            </section>
          </HeadingLevel>
          <nav
            aria-label="Previous and next page"
            className="grid gap-3 @md/docs:grid-cols-2"
          >
            <Button
              render={<a href="#api-keys" rel="prev" />}
              $border
              $rounded="xl"
              $p={3}
            >
              <ButtonSlot aria-hidden className="self-center rtl:-scale-x-100">
                <IconArrowLeft />
              </ButtonSlot>
              <ButtonContent className="flex-1">
                <ButtonDescription>Previous</ButtonDescription>
                <ButtonLabel>API keys</ButtonLabel>
              </ButtonContent>
            </Button>
            <Button
              render={<a href="#rate-limits" rel="next" />}
              $border
              $rounded="xl"
              $p={3}
            >
              <ButtonContent className="flex-1">
                <ButtonDescription className="text-end">Next</ButtonDescription>
                <ButtonLabel className="text-end">Rate limits</ButtonLabel>
              </ButtonContent>
              <ButtonSlot aria-hidden className="self-center rtl:-scale-x-100">
                <IconArrowRight />
              </ButtonSlot>
            </Button>
          </nav>
        </article>
      </HeadingLevel>
    </div>
  );
}
