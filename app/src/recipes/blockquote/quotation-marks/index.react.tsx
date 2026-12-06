import { Blockquote } from "@ariakit/ui/components/blockquote.ariakit.react";

interface Quote {
  language: string;
  lang: string;
  text: string;
}

const quotes: Quote[] = [
  {
    language: "English",
    lang: "en",
    text: "Good reading design gets out of the way.",
  },
  {
    language: "German",
    lang: "de",
    text: "Gutes Lesedesign tritt in den Hintergrund.",
  },
  {
    language: "French",
    lang: "fr",
    text: "Une bonne mise en page sait se faire oublier.",
  },
  {
    language: "Japanese",
    lang: "ja",
    text: "良い読書デザインは、言葉の邪魔をしない。",
  },
];

export default function Example() {
  return (
    <ul
      aria-label="Quotes in four languages"
      className="grid w-96 max-w-full gap-6"
    >
      {quotes.map((quote) => (
        <li key={quote.lang} className="grid gap-2">
          <p className="ak-ink-70 text-sm">{quote.language}</p>
          {/* $marks picks the marks for the lang of the quote and hangs the
              opening mark, so the text keeps one straight edge. */}
          <Blockquote lang={quote.lang} $marks $size={1.25}>
            <p>{quote.text}</p>
          </Blockquote>
        </li>
      ))}
    </ul>
  );
}
