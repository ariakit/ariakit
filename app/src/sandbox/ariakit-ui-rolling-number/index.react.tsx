/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { RollingNumber } from "@ariakit/ui/components/rolling-number.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

interface RowProps {
  term: string;
  value: number;
  locales: string;
  format?: Intl.NumberFormatOptions;
}

function Row({ term, value, locales, format }: RowProps) {
  return (
    <div className="contents">
      <Text render={<dt />} $ink={70}>
        {term}
      </Text>
      <dd>
        <RollingNumber value={value} locales={locales} format={format} />
      </dd>
    </div>
  );
}

interface RowsProps {
  rows: RowProps[];
}

function Rows({ rows }: RowsProps) {
  return (
    <dl className="grid w-64 grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-xl">
      {rows.map((row) => (
        <Row key={row.term} {...row} />
      ))}
    </dl>
  );
}

const hebrewRows: RowProps[] = [
  {
    term: "שינוי",
    value: 0.25,
    locales: "he-IL",
    format: { style: "percent", signDisplay: "always" },
  },
  { term: "יתרה", value: -12, locales: "he-IL" },
  {
    term: "מחיר בדולרים",
    value: 12,
    locales: "en-US",
    format: { style: "currency", currency: "USD" },
  },
];

const englishRows: RowProps[] = [
  {
    term: "Total in pounds",
    value: 2499,
    locales: "ar-EG",
    format: { style: "currency", currency: "EGP" },
  },
];

export default function RollingNumberExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Numbers in a right-to-left page"
        description="Numbers whose text runs from the left, such as a signed percent or a price in dollars, keep the sign and the units on the side where the text puts them."
        code={`
          <div dir="rtl" lang="he">
            <RollingNumber value={0.25} locales="he-IL" format={{ style: "percent", signDisplay: "always" }} />
            <RollingNumber value={12} locales="en-US" format={{ style: "currency", currency: "USD" }} />
          </div>
        `}
      >
        <div dir="rtl" lang="he">
          <Rows rows={hebrewRows} />
        </div>
      </Example>
      <Example
        title="Right-to-left number in a left-to-right page"
        description="An Arabic total keeps the currency on the side where the text puts it."
        code={`
          <RollingNumber value={2499} locales="ar-EG" format={{ style: "currency", currency: "EGP" }} />
        `}
      >
        <Rows rows={englishRows} />
      </Example>
      <Example
        title="Numbers with their own box"
        description="A number with its own padding, width, alignment, or centering keeps its text over the digits."
        code={`
          <RollingNumber value={1299} className="rounded-full bg-blue-100 px-3 py-1 text-blue-950" />
          <RollingNumber value={42} className="w-[6ch] bg-black/5 text-end" />
          <RollingNumber value={7} className="inline-flex size-10 items-center justify-center rounded-full bg-red-700 text-white" />
          <RollingNumber value={99} className="inline-grid h-10 w-16 place-content-center rounded-full bg-red-700 text-white" />
        `}
      >
        <p className="flex flex-wrap items-center gap-4 text-xl">
          <RollingNumber
            value={1299}
            locales="en-US"
            className="rounded-full bg-blue-100 px-3 py-1 text-blue-950"
          />
          <RollingNumber
            value={42}
            locales="en-US"
            className="w-[6ch] bg-black/5 text-end"
          />
          <RollingNumber
            value={7}
            locales="en-US"
            className="inline-flex size-10 items-center justify-center rounded-full bg-red-700 text-white"
          />
          <RollingNumber
            value={99}
            locales="en-US"
            className="inline-grid h-10 w-16 place-content-center rounded-full bg-red-700 text-white"
          />
        </p>
      </Example>
      <Example
        title="Numbers in styled text"
        description="An inherited text shadow, stroke, or fill stays on the digits, and hanging punctuation in Safari keeps the brackets of a negative amount."
        code={`
          <p className="[text-shadow:0_2px_6px_rgb(0_0_0/0.5)]">
            <RollingNumber value={8641} />
          </p>
          <p className="[-webkit-text-fill-color:white] [-webkit-text-stroke:2px_black]">
            <RollingNumber value={250} />
          </p>
          <p className="[hanging-punctuation:first_last]">
            <RollingNumber value={-12} format={{ style: "currency", currency: "USD", currencySign: "accounting" }} />
          </p>
        `}
      >
        <div className="grid gap-2 text-3xl font-semibold">
          <p className="[text-shadow:0_2px_6px_rgb(0_0_0/0.5)]">
            <RollingNumber value={8641} locales="en-US" />
          </p>
          <p className="[-webkit-text-fill-color:white] [-webkit-text-stroke:2px_black]">
            <RollingNumber value={250} locales="en-US" />
          </p>
          <p className="[hanging-punctuation:first_last]">
            <RollingNumber
              value={-12}
              locales="en-US"
              format={{
                style: "currency",
                currency: "USD",
                currencySign: "accounting",
              }}
            />
          </p>
        </div>
      </Example>
      <Example
        title="Number in an indented paragraph"
        description="The indent of the paragraph moves the number as a whole, not each digit."
        code={`
          <p className="indent-8">
            The store sold <RollingNumber value={1299} locales="en-US" /> mugs this week.
          </p>
        `}
      >
        <p className="w-64 indent-8 text-xl">
          The store sold <RollingNumber value={1299} locales="en-US" /> mugs
          this week.
        </p>
      </Example>
    </ExampleGrid>
  );
}
