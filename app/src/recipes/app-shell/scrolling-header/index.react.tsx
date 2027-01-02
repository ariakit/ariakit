import {
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLink,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellEnd,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellMainHeader,
  ShellMainIntro,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarHeader,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import {
  IconBell,
  IconCloud,
  IconCreditCard,
  IconCreditCardFilled,
  IconHome,
  IconHomeFilled,
  IconLifebuoy,
  IconSettings,
  IconSettingsFilled,
  IconUserCircle,
  IconUserSquareRounded,
  IconUserSquareRoundedFilled,
  IconWorld,
  IconWorldFilled,
} from "@tabler/icons-react";

interface UsageItem {
  product: string;
  usage: string;
  cost: string;
}

interface UsageFamily {
  id: string;
  name: string;
  items: UsageItem[];
}

const accountLinks = [
  {
    id: "overview",
    name: "Overview",
    icon: IconHome,
    currentIcon: IconHomeFilled,
  },
  {
    id: "domains",
    name: "Domains",
    icon: IconWorld,
    currentIcon: IconWorldFilled,
  },
  {
    id: "members",
    name: "Members",
    icon: IconUserSquareRounded,
    currentIcon: IconUserSquareRoundedFilled,
  },
  {
    id: "billing",
    name: "Billing",
    icon: IconCreditCard,
    currentIcon: IconCreditCardFilled,
  },
  {
    id: "settings",
    name: "Settings",
    icon: IconSettings,
    currentIcon: IconSettingsFilled,
  },
];

const billingLinks = [
  { id: "billing-subscriptions", name: "Subscriptions" },
  { id: "billing-usage", name: "Billable usage" },
  { id: "billing-invoices", name: "Invoices" },
];

const usage: UsageFamily[] = [
  {
    id: "usage-compute",
    name: "Compute",
    items: [
      { product: "Function requests", usage: "48.2M requests", cost: "$14.46" },
      { product: "Function CPU time", usage: "1.9B ms", cost: "$38.00" },
      { product: "Scheduled jobs", usage: "8,640 runs", cost: "$0.00" },
      { product: "Container hours", usage: "720 h", cost: "$21.60" },
      { product: "Queue operations", usage: "3.1M operations", cost: "$1.24" },
    ],
  },
  {
    id: "usage-storage",
    name: "Storage",
    items: [
      { product: "Object storage", usage: "412 GB-month", cost: "$6.18" },
      { product: "Object reads", usage: "22.7M reads", cost: "$8.17" },
      { product: "Object writes", usage: "1.4M writes", cost: "$6.30" },
      { product: "Key-value reads", usage: "96.3M reads", cost: "$48.15" },
      { product: "Key-value writes", usage: "2.2M writes", cost: "$11.00" },
      { product: "Database rows read", usage: "5.8B rows", cost: "$5.80" },
      { product: "Database storage", usage: "18 GB-month", cost: "$2.25" },
    ],
  },
  {
    id: "usage-media",
    name: "Media",
    items: [
      { product: "Image transformations", usage: "182K images", cost: "$9.10" },
      { product: "Video minutes stored", usage: "3,200 min", cost: "$16.00" },
      { product: "Video minutes played", usage: "41,500 min", cost: "$41.50" },
    ],
  },
  {
    id: "usage-network",
    name: "Network",
    items: [
      { product: "Load balancer hours", usage: "1,488 h", cost: "$7.44" },
      { product: "DNS queries", usage: "12.6M queries", cost: "$2.52" },
      { product: "Data transfer out", usage: "1.2 TB", cost: "$0.00" },
      { product: "Private tunnels", usage: "2 tunnels", cost: "$10.00" },
    ],
  },
];

export default function Example() {
  return (
    <Shell>
      {/* Nest the main shell beside the full-height sidebar. */}
      <ShellSidebar aria-label="Account" landmark="nav">
        <ShellSidebarHeader $p={2}>
          <SlotFrame $p={2} $weight="semibold">
            <SlotFrameSlot $size="lg" aria-hidden>
              <IconCloud stroke={1.5} />
            </SlotFrameSlot>
            <SlotFrameText>Acme Cloud</SlotFrameText>
          </SlotFrame>
        </ShellSidebarHeader>
        <ShellSidebarBody $p={2}>
          <Nav $cover>
            {accountLinks.map((link) => (
              <NavLink
                key={link.id}
                href={`#${link.id}`}
                aria-current={link.id === "billing" ? "page" : undefined}
              >
                <NavSlot>
                  {link.id === "billing" ? (
                    <link.currentIcon aria-hidden />
                  ) : (
                    <link.icon aria-hidden />
                  )}
                </NavSlot>
                <NavLinkLabel>{link.name}</NavLinkLabel>
              </NavLink>
            ))}
          </Nav>
        </ShellSidebarBody>
      </ShellSidebar>

      <Shell>
        {/* The sticky main header takes over once the page header scrolls
            away. */}
        <ShellHeader $sticky={false} $p={2}>
          <ShellStart>
            <Breadcrumb aria-label="Breadcrumb">
              <BreadcrumbLink href="#overview">Acme Cloud</BreadcrumbLink>
              <BreadcrumbCurrent separator={{ $kind: "chevron" }}>
                Billing
              </BreadcrumbCurrent>
            </Breadcrumb>
          </ShellStart>
          <ShellEnd>
            <ButtonGroup aria-label="Account actions" $p={0}>
              <Button>
                <ButtonSlot>
                  <IconLifebuoy aria-hidden />
                </ButtonSlot>
                <ButtonLabel>Support</ButtonLabel>
              </Button>
              <Button aria-label="Notifications">
                <ButtonSlot>
                  <IconBell aria-hidden />
                </ButtonSlot>
              </Button>
              <Button aria-label="Profile">
                <ButtonSlot>
                  <IconUserCircle aria-hidden />
                </ButtonSlot>
              </Button>
            </ButtonGroup>
          </ShellEnd>
        </ShellHeader>

        <ShellMain $maxWidth="64rem">
          <ShellMainHeader $blur>
            <Nav aria-label="Billing" $kind="segmented" $layout="horizontal">
              {billingLinks.map((link) => (
                <NavLink
                  key={link.id}
                  $kind="segmented"
                  href={`#${link.id}`}
                  aria-current={
                    link.id === "billing-usage" ? "page" : undefined
                  }
                  text={link.name}
                />
              ))}
            </Nav>
          </ShellMainHeader>

          <ShellMainIntro>
            <Prose>
              <Heading>Billing</Heading>
              <HeadingDescription>
                Plans, usage, and invoices of the Acme Cloud account.
              </HeadingDescription>
            </Prose>
          </ShellMainIntro>

          <ShellMainBody>
            <Prose>
              <p>
                Usage of the current billing period, by product family:{" "}
                <Link href="#usage-compute">compute</Link>,{" "}
                <Link href="#usage-storage">storage</Link>,{" "}
                <Link href="#usage-media">media</Link>, and{" "}
                <Link href="#usage-network">network</Link>.
              </p>
            </Prose>
            <Table
              aria-label="Billable usage"
              container={{ $border: true }}
              $borderInline={false}
            >
              <TableRowGroup group="head">
                <TableRow>
                  <TableCell $grow>Product</TableCell>
                  <TableCell $fit numeric>
                    Usage
                  </TableCell>
                  <TableCell $fit numeric>
                    Cost
                  </TableCell>
                </TableRow>
              </TableRowGroup>
              {usage.map((family) => (
                <TableRowGroup key={family.id}>
                  <TableRow $hover={false}>
                    {/* The link above the table scrolls this cell to the
                        top of the page, below the sticky main header. */}
                    <TableCell
                      id={family.id}
                      header="row"
                      scope="rowgroup"
                      colSpan={3}
                    >
                      {family.name}
                    </TableCell>
                  </TableRow>
                  {family.items.map((item) => (
                    <TableRow key={item.product} $hover={false}>
                      <TableCell>{item.product}</TableCell>
                      <TableCell $fit numeric $ink={70}>
                        {item.usage}
                      </TableCell>
                      <TableCell $fit numeric>
                        {item.cost}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableRowGroup>
              ))}
            </Table>
          </ShellMainBody>
        </ShellMain>
      </Shell>
    </Shell>
  );
}
