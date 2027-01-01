import { HeadingLevel } from "@ariakit/react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";

export default function Example() {
  return (
    <div className="grid max-w-full gap-3">
      <HeadingLevel level={2}>
        <Heading>Banana bread</Heading>
        <p>A soft bread that is ready in about an hour.</p>
        <HeadingLevel>
          <Heading>Ingredients</Heading>
          <p>Bananas, flour, eggs, butter, and sugar.</p>
        </HeadingLevel>
        <HeadingLevel>
          <Heading>Steps</Heading>
          <p>Mix everything, and bake it until the top is brown.</p>
        </HeadingLevel>
      </HeadingLevel>
    </div>
  );
}
