import * as ak from "@ariakit/react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellEnd,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellMainIntro,
  ShellStart,
  ShellFeature,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { Check, Hexagon, Minus } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

// Plans are columns, and features are grouped in row groups with a header row
// each. The plan row sticks below the page header, so the plan names stay in
// view on a long list. The recommended plan has a tinted column. Below 48rem, a
// plan picker shows one plan column at a time.
export default function Example() {
  const [shownPlan, setShownPlan] = useState(
    plans.findIndex((plan) => plan.recommended),
  );

  // The recommended plan paints a light brand surface on each of its cells, and
  // a narrow table hides the plans that the picker doesn't show.
  const getPlanColumnProps = (index: number, className = "") => {
    const plan = plans[index];
    const hidden = index !== shownPlan && "@max-[48rem]/pricing:hidden";
    return {
      className: [className, hidden].filter(Boolean).join(" "),
      ...(plan?.recommended && ({ $layer: "brand", $mix: 8 } as const)),
    };
  };

  return (
    <Shell>
      <ShellHeader $blur>
        <ShellStart>
          <span className="flex items-center gap-2 font-semibold">
            <Hexagon strokeWidth={1.5} className="size-5" />
            Northwind
          </span>
        </ShellStart>
        <ShellEnd>
          <div className="flex gap-2">
            <Button>
              <ButtonLabel>Log in</ButtonLabel>
            </Button>
            <Button $kind="bevel" $layer="brand">
              <ButtonLabel>Sign up</ButtonLabel>
            </Button>
          </div>
        </ShellEnd>
      </ShellHeader>
      <ShellMain $maxWidth="64rem">
        <ShellMainIntro>
          <Prose className="text-center">
            <Heading render={<h1 />}>Compare plans</Heading>
            <HeadingDescription>
              Every plan includes unlimited orders and the storefront editor.
              Pick the plan that fits the size of your team.
            </HeadingDescription>
          </Prose>
        </ShellMainIntro>
        <ShellMainBody>
          <ShellFeature>
            {/* A band can't be a query container, so a wrapper is. */}
            <div className="@container/pricing">
              <div className="mb-4 hidden justify-center @max-[48rem]/pricing:flex">
                <ak.RadioProvider
                  value={String(shownPlan)}
                  setValue={(value) => setShownPlan(Number(value))}
                >
                  <ak.RadioGroup aria-label="Plan" render={<ButtonGroup />}>
                    {plans.map((plan, index) => (
                      <ak.Radio
                        key={plan.name}
                        value={String(index)}
                        type="button"
                        render={<Button $selectedOffset={2} />}
                      >
                        <ButtonLabel>{plan.name}</ButtonLabel>
                      </ak.Radio>
                    ))}
                  </ak.RadioGroup>
                </ak.RadioProvider>
              </div>
              <Table
                aria-label="Compare plans"
                $borderBlock
                scroller={<div />}
                className="table-fixed"
              >
                <TableRowGroup group="head" $sticky="top">
                  <TableRow>
                    <TableCell className="w-1/3 align-bottom">
                      <span className="sr-only">Feature</span>
                    </TableCell>
                    {plans.map((plan, index) => (
                      <TableCell
                        key={plan.name}
                        $nowrap={false}
                        {...getPlanColumnProps(index, "align-top")}
                      >
                        <span className="flex flex-col items-start gap-2 py-2">
                          {/* The badge moves under the name when the column
                              is too narrow for both. */}
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base">
                            {plan.name}
                            {plan.recommended && (
                              <Badge $layer="brand" $size={0.6875}>
                                <BadgeLabel>Popular</BadgeLabel>
                              </Badge>
                            )}
                          </span>
                          <Text $ink={100} $weight="normal" className="grid">
                            <span className="text-2xl font-semibold tabular-nums">
                              {plan.price}
                            </span>
                            <Text $size="sm" $ink={70}>
                              {plan.per}
                            </Text>
                          </Text>
                          <Button
                            $kind={plan.recommended ? "bevel" : "flat"}
                            $layer={plan.recommended ? "brand" : undefined}
                            $border={!plan.recommended}
                            className="w-full"
                          >
                            <ButtonLabel>{plan.action}</ButtonLabel>
                          </Button>
                        </span>
                      </TableCell>
                    ))}
                  </TableRow>
                </TableRowGroup>
                {featureGroups.map((group) => (
                  <TableRowGroup key={group.name}>
                    <TableRow $hover={false}>
                      <TableCell
                        header="row"
                        scope="rowgroup"
                        $size="md"
                        className="pt-8"
                      >
                        {group.name}
                      </TableCell>
                      {/*
                       * Empty cells keep the tint of the recommended column.
                       */}
                      {plans.map((plan, index) => (
                        <TableCell
                          key={plan.name}
                          {...getPlanColumnProps(index)}
                        />
                      ))}
                    </TableRow>
                    {group.features.map((feature) => (
                      <TableRow key={feature.name} $hover={false}>
                        <TableCell header="row" $weight="normal">
                          {feature.name}
                        </TableCell>
                        {feature.values.map((value, index) => {
                          const plan = plans[index];
                          if (!plan) return null;
                          return (
                            <TableCell
                              key={plan.name}
                              {...getPlanColumnProps(index)}
                            >
                              <FeatureValue value={value} />
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableRowGroup>
                ))}
              </Table>
            </div>
          </ShellFeature>
        </ShellMainBody>
      </ShellMain>
    </Shell>
  );
}

function FeatureValue({ value }: { value: ReactNode }) {
  if (value === true) {
    return (
      <Text $text="brand" render={<span />} className="inline-flex">
        <Check aria-hidden className="size-5" />
        <span className="sr-only">Included</span>
      </Text>
    );
  }
  if (value === false) {
    return (
      <Text $ink={40} className="inline-flex">
        <Minus aria-hidden className="size-5" />
        <span className="sr-only">Not included</span>
      </Text>
    );
  }
  return value;
}

interface Plan {
  name: string;
  price: string;
  per: string;
  action: string;
  recommended?: boolean;
}

const plans: Plan[] = [
  { name: "Free", price: "$0", per: "forever", action: "Start for free" },
  {
    name: "Starter",
    price: "$12",
    per: "per seat, monthly",
    action: "Start trial",
  },
  {
    name: "Business",
    price: "$24",
    per: "per seat, monthly",
    action: "Start trial",
    recommended: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    per: "billed yearly",
    action: "Contact sales",
  },
];

const featureGroups: {
  name: string;
  features: { name: string; values: ReactNode[] }[];
}[] = [
  {
    name: "Store",
    features: [
      { name: "Products", values: ["50", "1,000", "Unlimited", "Unlimited"] },
      { name: "Staff accounts", values: ["1", "5", "25", "Unlimited"] },
      { name: "Custom domain", values: [false, true, true, true] },
      { name: "Gift cards", values: [false, true, true, true] },
    ],
  },
  {
    name: "Payments",
    features: [
      {
        name: "Transaction fee",
        values: ["2.0%", "1.0%", "0.5%", "Custom"],
      },
      { name: "Multiple currencies", values: [false, false, true, true] },
      { name: "Fraud review", values: [false, true, true, true] },
    ],
  },
  {
    name: "Support",
    features: [
      { name: "Help center", values: [true, true, true, true] },
      { name: "Email support", values: [false, true, true, true] },
      { name: "Phone support", values: [false, false, true, true] },
      { name: "Dedicated manager", values: [false, false, false, true] },
      { name: "Uptime agreement", values: [false, false, "99.9%", "99.99%"] },
    ],
  },
];
