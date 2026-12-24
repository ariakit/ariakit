import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import { Toc, TocLink } from "@ariakit/ui/components/toc.ariakit.react";
import { Fragment, useState } from "react";

const sections = [
  { slug: "overview", text: "Overview", paragraphs: 6 },
  { slug: "usage", text: "Usage", paragraphs: 6 },
  { slug: "styling", text: "Styling", paragraphs: 6 },
  { slug: "notes", text: "Notes", paragraphs: 1 },
  { slug: "credits", text: "Credits", paragraphs: 1 },
];

export default function Example() {
  const [short, setShort] = useState(false);
  const links = short
    ? sections.filter((section) => section.paragraphs > 1)
    : sections;
  return (
    <>
      {/* The root element clips its overflow, so the body scrolls on its own
          instead of the page, as in some app shells. React renders a style
          element only with one text child. */}
      <style>
        {
          "html { overflow: hidden; height: 100%; } body { overflow: auto; height: 100%; }"
        }
      </style>
      <div className="grid w-full max-w-3xl grid-cols-[minmax(0,1fr)_auto] gap-8">
        <Prose>
          {sections.map((section) => (
            <Fragment key={section.slug}>
              <Heading id={section.slug} render={<h2 />} $level={4}>
                {section.text}
              </Heading>
              {Array.from({ length: section.paragraphs }, (_, index) => (
                <p key={index}>
                  The body scrolls this text. The short final sections can't
                  reach the top, so they become current near the end.
                </p>
              ))}
            </Fragment>
          ))}
        </Prose>
        <div className="sticky top-4 grid w-44 gap-3 self-start">
          <Toc label="On this page">
            {links.map((section) => (
              <TocLink key={section.slug} href={`#${section.slug}`}>
                {section.text}
              </TocLink>
            ))}
          </Toc>
          <Button aria-pressed={short} onClick={() => setShort(!short)}>
            Show fewer links
          </Button>
        </div>
      </div>
    </>
  );
}
