/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Avatar,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonSeparator,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type { ComboboxSelectProps } from "@ariakit/ui/components/combobox.ariakit.react";
import {
  ComboboxDescription,
  ComboboxField,
  ComboboxFieldContent,
  ComboboxItem,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import type { InputErrorProps } from "@ariakit/ui/components/input.ariakit.react";
import {
  Input,
  InputDescription,
  InputError,
  InputField,
  InputFieldContent,
  InputFieldGrid,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import {
  Popover,
  PopoverDisclosure,
  PopoverProvider,
} from "@ariakit/ui/components/popover.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  inputError,
  inputErrorIcon,
  inputErrorText,
  inputPlaceholder,
} from "@ariakit/ui/styles/input";
import {
  IconAlertCircle,
  IconArrowUp,
  IconCircleDot,
  IconExternalLink,
  IconFilter2,
  IconLock,
  IconMapPin,
  IconMicrophone,
  IconSearch,
  IconShare2,
} from "@tabler/icons-react";
import { useId, useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

// A local image, so the screenshots never wait on the network.
const avatarImage =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%23f59e0b'/%3E%3Ccircle cx='20' cy='16' r='7' fill='%23fff7ed'/%3E%3Cpath d='M6 40c2-9 7-13 14-13s12 4 14 13z' fill='%23fff7ed'/%3E%3C/svg%3E";

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

function ErrorThatClears() {
  const [value, setValue] = useState("marta.oliveira");
  const invalid = !EMAIL_PATTERN.test(value);
  return (
    <InputField className="w-full">
      <InputLabel htmlFor="input-error-clears">Work email</InputLabel>
      <Input
        id="input-error-clears"
        type="email"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby="input-error-clears-error"
      />
      {/* The error stays in place and holds an empty string once the value is
          valid. */}
      <InputError id="input-error-clears-error">
        {invalid ? "Enter an email address like marta@example.com." : ""}
      </InputError>
    </InputField>
  );
}

function ErrorThatKeepsItsLine() {
  const [value, setValue] = useState("555 01");
  const invalid = value.replace(/\D/g, "").length < 7;
  return (
    <InputField className="w-full">
      <InputLabel htmlFor="input-error-line">Phone</InputLabel>
      <Input
        id="input-error-line"
        type="tel"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby="input-error-line-error"
      />
      {/* A non-breaking space keeps the line of the error, so the content
          below does not move when the error clears. */}
      <InputError id="input-error-line-error">
        {invalid ? "Enter at least 7 digits." : "\u00a0"}
      </InputError>
    </InputField>
  );
}

interface ErrorThatShowsOnBlurProps extends InputErrorProps {
  id: string;
}

function ErrorThatShowsOnBlur({ id, ...props }: ErrorThatShowsOnBlurProps) {
  const [value, setValue] = useState("marta oliveira");
  const [touched, setTouched] = useState(false);
  const error = touched && /\s/.test(value) ? "Remove the spaces." : null;
  return (
    <InputField className="w-full">
      <InputLabel htmlFor={id}>Username</InputLabel>
      <Input
        id={id}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => setTouched(true)}
        aria-invalid={!!error || undefined}
        aria-describedby={`${id}-error`}
      />
      {/* The error appears when focus leaves the field, so the live region is
          there before its text. */}
      <InputError {...props} id={`${id}-error`} role="alert">
        {error}
      </InputError>
    </InputField>
  );
}

interface MessageComposerLabels {
  message: string;
  placeholder: string;
  actions: string;
  dictate: string;
  send: string;
}

const englishComposerLabels: MessageComposerLabels = {
  message: "Message",
  placeholder: "Write a message",
  actions: "Message actions",
  dictate: "Dictate",
  send: "Send",
};

const arabicComposerLabels: MessageComposerLabels = {
  message: "الرسالة",
  placeholder: "اكتب رسالة",
  actions: "إجراءات الرسالة",
  dictate: "إملاء",
  send: "إرسال",
};

interface MessageComposerProps {
  labels?: MessageComposerLabels;
}

function MessageComposer({
  labels = englishComposerLabels,
}: MessageComposerProps) {
  return (
    <InputGroup $rounded="3xl" $p={3} className="text-sm">
      <Input aria-label={labels.message} placeholder={labels.placeholder} />
      <InputSlot $kind="box" $size="2xl">
        <ButtonGroup aria-label={labels.actions} $p="none" $gap="md">
          <Button type="button" aria-label={labels.dictate} $size="sm">
            <ButtonSlot>
              <IconMicrophone aria-hidden />
            </ButtonSlot>
          </Button>
          <Button aria-label={labels.send} $size="sm" $layer="canvas" $invert>
            <ButtonSlot>
              <IconArrowUp aria-hidden />
            </ButtonSlot>
          </Button>
        </ButtonGroup>
      </InputSlot>
    </InputGroup>
  );
}

interface LeadingSlotSelectProps extends Pick<
  ComboboxSelectProps,
  "icon" | "chevron"
> {
  label: string;
  values: string[];
  hint?: string;
}

function LeadingSlotSelect({
  label,
  values,
  hint,
  ...props
}: LeadingSlotSelectProps) {
  const id = useId();
  return (
    <ComboboxProvider defaultSelectedValue={values[0]}>
      <ComboboxField $orientation="horizontal">
        <ComboboxSelectLabel>{label}</ComboboxSelectLabel>
        <ComboboxFieldContent>
          <ComboboxSelect {...props} aria-describedby={hint && id} />
          {hint && <ComboboxDescription id={id}>{hint}</ComboboxDescription>}
        </ComboboxFieldContent>
      </ComboboxField>
      <ComboboxPopover unmountOnHide>
        {values.map((value) => (
          <ComboboxItem key={value} value={value} />
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

export default function InputExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="An empty field that shows its placeholder in the muted ink."
        code={`
          <Input />
        `}
      >
        <Input aria-label="Full name" placeholder="Marta Oliveira" />
      </Example>

      <Example
        title="Labeled field with hint"
        description="A visible label above a field that has a value, and a hint that the field references as its description."
        code={`
          <Text render={<label />}>Display name</Text>
          <Input />
          <Text>…</Text>
        `}
      >
        <div className="grid w-full gap-1.5">
          <Text
            render={<label htmlFor="input-display-name" />}
            $size="sm"
            className="font-medium"
          >
            Display name
          </Text>
          <Input
            id="input-display-name"
            defaultValue="Marta Oliveira"
            aria-describedby="input-display-name-hint"
          />
          <Text id="input-display-name-hint" $size="sm" $ink={70}>
            Shown on your public profile.
          </Text>
        </div>
      </Example>

      <Example
        title="Invalid"
        description="A field marked invalid, with a danger edge and an error message that the field references."
        code={`
          <Text render={<label />}>Email</Text>
          <Input aria-invalid />
          <Text $text="danger">…</Text>
        `}
      >
        <div className="grid w-full gap-1.5">
          <Text
            render={<label htmlFor="input-email" />}
            $size="sm"
            className="font-medium"
          >
            Email
          </Text>
          <Input
            id="input-email"
            defaultValue="not an email"
            aria-invalid
            aria-describedby="input-email-error"
          />
          <Text id="input-email-error" $text="danger" $size="sm">
            Enter a valid email address.
          </Text>
        </div>
      </Example>

      <Example
        title="Error with a long message"
        description="An error icon sits on the first line, and the wrapped lines start under the text, not under the icon. The link stays in the line of text."
        code={`
          <InputError>
            Another account uses this address. <Link /> or use…
          </InputError>
        `}
      >
        <InputField className="w-56 max-w-full">
          <InputLabel htmlFor="input-error-long">Email</InputLabel>
          <Input
            id="input-error-long"
            type="email"
            defaultValue="marta@example.com"
            aria-invalid
            aria-describedby="input-error-long-error"
          />
          <InputError id="input-error-long-error">
            Another account uses this address.{" "}
            <Link href="#sign-in">Sign in</Link> or use a different address.
          </InputError>
        </InputField>
      </Example>

      <Example
        title="Error in right-to-left text"
        description="In a right-to-left language, the error icon moves to the right of the first line, and the wrapped lines start under the text."
        code={`
          <InputField dir="rtl" lang="ar">
            <InputError>…</InputError>
          </InputField>
        `}
      >
        <InputField dir="rtl" lang="ar" className="w-56 max-w-full">
          <InputLabel htmlFor="input-error-rtl">البريد الإلكتروني</InputLabel>
          <Input
            id="input-error-rtl"
            type="email"
            defaultValue="marta.oliveira"
            aria-invalid
            aria-describedby="input-error-rtl-error"
          />
          <InputError id="input-error-rtl-error">
            أدخل عنوان بريد إلكتروني يحتوي على الرمز @ واسم النطاق.
          </InputError>
        </InputField>
      </Example>

      <Example
        title="Error with another icon"
        description="A lock icon replaces the alert icon. The icon has a label, but the error hides its icon from screen readers, so the field reads only the error text."
        code={`
          <InputError icon={<IconLock aria-label="Locked" />}>…</InputError>
        `}
      >
        <InputField className="w-full">
          <InputLabel htmlFor="input-error-icon">Account email</InputLabel>
          <Input
            id="input-error-icon"
            type="email"
            defaultValue="marta@example.com"
            aria-invalid
            aria-describedby="input-error-icon-error"
          />
          <InputError
            id="input-error-icon-error"
            icon={<IconLock aria-label="Locked" />}
          >
            This account is locked.
          </InputError>
        </InputField>
      </Example>

      <Example
        title="Error without an icon"
        description="An error with its icon removed starts at the same edge as the hint below it."
        code={`
          <InputError icon={false}>…</InputError>
          <InputDescription>…</InputDescription>
        `}
      >
        <InputField className="w-full">
          <InputLabel htmlFor="input-error-no-icon">
            Verification code
          </InputLabel>
          <Input
            id="input-error-no-icon"
            defaultValue="481 2"
            aria-invalid
            aria-describedby="input-error-no-icon-error input-error-no-icon-hint"
          />
          <InputError id="input-error-no-icon-error" icon={false}>
            The code has 6 digits.
          </InputError>
          <InputDescription id="input-error-no-icon-hint">
            We sent it to your phone.
          </InputDescription>
        </InputField>
      </Example>

      <Example
        title="Error from style recipes"
        description="An error built from the inputError, inputErrorIcon, and inputErrorText style recipes, without the InputError component. The icon part comes first and is hidden from screen readers. The text part takes the danger color."
        code={`
          <div {...inputError.jsx()}>
            <span {...inputErrorIcon.jsx()} aria-hidden="true">
              <IconAlertCircle />
            </span>
            <span {...inputErrorText.jsx()}>…</span>
          </div>
        `}
      >
        <InputField className="w-full">
          <InputLabel htmlFor="input-error-recipe">Billing email</InputLabel>
          <Input
            id="input-error-recipe"
            type="email"
            defaultValue="billing"
            aria-invalid
            aria-describedby="input-error-recipe-error"
          />
          <div id="input-error-recipe-error" {...inputError.jsx()}>
            <span {...inputErrorIcon.jsx()} aria-hidden="true">
              <IconAlertCircle />
            </span>
            <span {...inputErrorText.jsx()}>
              Enter an email address like billing@example.com.
            </span>
          </div>
        </InputField>
      </Example>

      <Example
        title="Error on a panel"
        description="Frame variants put the error on a danger panel, which gets padding and rounded corners. The icon moves into the side padding, like the icon of a button, and the text keeps the danger color on the panel."
        code={`
          <InputError $layer="danger" $mix={15}>
            Another account uses this address. <Link /> or use…
          </InputError>
        `}
      >
        <InputField className="w-56 max-w-full">
          <InputLabel htmlFor="input-error-panel">Email</InputLabel>
          <Input
            id="input-error-panel"
            type="email"
            defaultValue="marta@example.com"
            aria-invalid
            aria-describedby="input-error-panel-error"
          />
          <InputError id="input-error-panel-error" $layer="danger" $mix={15}>
            Another account uses this address.{" "}
            <Link href="#sign-in">Sign in</Link> or use a different address.
          </InputError>
        </InputField>
      </Example>

      <Example
        title="Error on a panel with a custom icon size and gap"
        description="The icon size and gap properties work on a panel too. The gap is the whole space after the icon, also where the icon moves into the side padding."
        code={`
          <InputField className="[--field-error-icon-size:1em] [--field-error-icon-gap:0.25em]">
            <InputError $layer="danger" $mix={15}>…</InputError>
          </InputField>
        `}
      >
        <InputField className="w-56 max-w-full [--field-error-icon-size:1em] [--field-error-icon-gap:0.25em]">
          <InputLabel htmlFor="input-error-panel-gap">Promo code</InputLabel>
          <Input
            id="input-error-panel-gap"
            defaultValue="SPRING"
            aria-invalid
            aria-describedby="input-error-panel-gap-error"
          />
          <InputError
            id="input-error-panel-gap-error"
            $layer="danger"
            $mix={15}
          >
            This code expired in March.
          </InputError>
        </InputField>
      </Example>

      <Example
        title="Error on a panel with a large icon"
        description="An icon taller than its line leaves little room above it. The gap after it follows that room, but it keeps a minimum, also with more padding."
        code={`
          <InputField className="[--field-error-icon-size:3em]">
            <InputError $layer="danger" $mix={15} $p={4}>…</InputError>
          </InputField>
        `}
      >
        <InputField className="w-56 max-w-full [--field-error-icon-size:3em]">
          <InputLabel htmlFor="input-error-panel-large">Card number</InputLabel>
          <Input
            id="input-error-panel-large"
            defaultValue="4000 0000"
            aria-invalid
            aria-describedby="input-error-panel-large-error"
          />
          <InputError
            id="input-error-panel-large-error"
            $layer="danger"
            $mix={15}
            $p={4}
          >
            The number is too short.
          </InputError>
        </InputField>
      </Example>

      <Example
        title="Error in centered text"
        description="In a centered field, the error text centers in the space after the icon, like the label and the hint."
        code={`
          <InputField className="text-center">
            <InputError>…</InputError>
          </InputField>
        `}
      >
        <InputField className="w-full text-center">
          <InputLabel htmlFor="input-error-centered">
            Verification code
          </InputLabel>
          <Input
            id="input-error-centered"
            defaultValue="481 2"
            aria-invalid
            aria-describedby="input-error-centered-error input-error-centered-hint"
          />
          <InputError id="input-error-centered-error">
            The code has 6 digits.
          </InputError>
          <InputDescription id="input-error-centered-hint">
            We sent it to your phone.
          </InputDescription>
        </InputField>
      </Example>

      <Example
        title="Error that clears"
        description="The error stays in place and holds an empty string once the value is valid. The icon goes away with the text."
        code={`
          <InputError>{invalid ? "Enter an email…" : ""}</InputError>
        `}
      >
        <ErrorThatClears />
      </Example>

      <Example
        title="Error that keeps its line"
        description="A non-breaking space keeps the line of the error after it clears, so the content below does not move. The icon goes away with the text."
        code={`
          <InputError>{invalid ? "Enter at least 7 digits." : "\\u00a0"}</InputError>
        `}
      >
        <ErrorThatKeepsItsLine />
      </Example>

      <Example
        title="Error that shows on blur"
        description="The error holds null until focus leaves the field with an invalid value. Then the text and the icon show, and the alert role announces the text."
        code={`
          <InputError role="alert">{error}</InputError>
        `}
      >
        <ErrorThatShowsOnBlur id="input-error-blur" />
      </Example>

      <Example
        title="Error on a panel that shows on blur"
        description="While the error holds null, the panel is visually hidden, so no empty box shows, but the alert stays in the accessibility tree. When focus leaves the field with an invalid value, the panel shows with the text and the icon."
        code={`
          <InputError $layer="danger" $mix={15} role="alert">
            {error}
          </InputError>
        `}
      >
        <ErrorThatShowsOnBlur
          id="input-error-panel-blur"
          $layer="danger"
          $mix={15}
        />
      </Example>

      <Example
        title="Disabled"
        description="The field lies flat on the surface, with a faint edge, dimmed text and a not-allowed cursor."
        code={`
          <Input disabled />
        `}
      >
        <Input aria-label="Username" defaultValue="marta" disabled />
      </Example>

      <Example
        title="Disabled inverted"
        description="An inverted field fades into the surface around it while its input is disabled, so it does not look enabled."
        code={`
          <Input $invert disabled />
        `}
      >
        <Input aria-label="Username" defaultValue="marta" $invert disabled />
      </Example>

      <Example
        title="Disabled colors"
        description="A colored field fades into the surface around it while its input is disabled, so it does not look enabled. A disabled fieldset fades it without the disabled prop."
        code={`
          <Input $layer="danger" disabled />
          <fieldset disabled>
            <Input $layer="brand" />
          </fieldset>
        `}
      >
        <Input
          aria-label="Coupon"
          defaultValue="SAVE20"
          $layer="danger"
          disabled
        />
        <fieldset disabled>
          <Input aria-label="Referral" defaultValue="marta" $layer="brand" />
        </fieldset>
      </Example>

      <Example
        title="Subtle edge"
        description="A lighter edge. The default is the lightest edge that meets the contrast minimum for a field boundary, so the lighter edge needs the contrast floor turned off. Use this only where something else marks the field."
        code={`
          <Input $edgeWeight="normal" $edgeContrast={false} />
        `}
      >
        <Input
          aria-label="Company"
          placeholder="Oliveira Studio Ltd."
          $edgeWeight="normal"
          $edgeContrast={false}
        />
      </Example>

      <Example
        title="Pill"
        description="A full radius, as on search fields."
        code={`
          <Input $rounded="full" />
        `}
      >
        <Input
          aria-label="Search articles"
          placeholder="Search articles"
          $rounded="full"
        />
      </Example>

      <Example
        title="Pill group with a text prefix"
        description="The prefix moves in from the round end and keeps the text gap to the input."
        code={`
          <InputGroup $rounded="full">
            <InputSlot $kind="text">$</InputSlot>
            <Input aria-label="Amount" />
          </InputGroup>
        `}
      >
        <InputGroup $rounded="full">
          <InputSlot aria-hidden $kind="text" className="ak-ink-60">
            $
          </InputSlot>
          <Input aria-label="Amount" placeholder="0.00" />
        </InputGroup>
      </Example>

      <Example
        title="Compact"
        description="Less padding around the text, at the same font size."
        code={`
          <Input $p={1} />
        `}
      >
        <Input aria-label="City" placeholder="London" $p={1} />
      </Example>

      <Example
        title="Small"
        description="The small control size. The field sets its own font size, and its padding and radius scale with it."
        code={`
          <Text render={<label />}>
            Postal code
            <Input $size="sm" />
          </Text>
        `}
      >
        <Text render={<label />} className="grid w-full gap-1.5">
          <span className="font-medium">Postal code</span>
          <Input placeholder="SW1A 1AA" $size="sm" />
        </Text>
      </Example>

      <Example
        title="Thick focus ring"
        description="Tab into the field to see a thicker ring. A click shows it too."
        code={`
          <Input $focus={3} />
        `}
      >
        <Input aria-label="Tag" placeholder="design" $focus={3} />
      </Example>

      <Example
        title="Textarea"
        description="The same recipe on a multi-line field. The rows keep a comfortable line height."
        code={`
          <Input render={<textarea rows={3} />} />
        `}
      >
        <Input
          render={<textarea rows={3} />}
          aria-label="Notes"
          defaultValue={"First line\nSecond line\nThird line"}
          className="w-full resize-y"
        />
      </Example>

      <Example
        title="Date field"
        description="A native date input keeps the height of a text field next to the browser's picker controls."
        code={`
          <Input type="date" />
        `}
      >
        <Input type="date" aria-label="Start date" defaultValue="2026-09-10" />
      </Example>

      <Example
        title="Field with leading icon"
        description="An icon shares the field with a plain input. Clicking the field surface focuses the input."
        code={`
          <InputGroup>
            <InputSlot><IconFilter2 aria-hidden /></InputSlot>
            <input aria-label="Filter components" />
          </InputGroup>
        `}
      >
        <InputGroup>
          <InputSlot className="ak-ink-60">
            <IconFilter2 aria-hidden />
          </InputSlot>
          <input
            aria-label="Filter components"
            placeholder="Filter components"
            className="min-w-0 flex-1"
          />
        </InputGroup>
      </Example>

      <Example
        title="Grouped Input"
        description="Input uses the group's border, padding and size when placed inside InputGroup."
        code={`
          <InputGroup $size="sm">
            <InputSlot>@</InputSlot>
            <Input aria-label="Handle" />
          </InputGroup>
        `}
      >
        <InputGroup $size="sm">
          <InputSlot className="ak-ink-60">@</InputSlot>
          <Input aria-label="Handle" placeholder="marta" />
        </InputGroup>
      </Example>

      <Example
        title="Share link with copy button"
        description="A read-only link with a prefix and an action button in one field. Clicking the field surface focuses the input; Copy keeps its own focus."
        code={`
          <InputGroup>
            <span className="flex min-w-0 flex-1 items-center gap-2">
              <Text>https://</Text>
              <input aria-label="Share link" readOnly />
            </span>
            <InputSlot $kind="box" $size="2xl">
              <Button $size="sm">Copy</Button>
            </InputSlot>
          </InputGroup>
        `}
      >
        <InputGroup>
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <Text $ink={60}>https://</Text>
            <input
              aria-label="Share link"
              defaultValue="ariakit.com/ui"
              readOnly
              className="min-w-0 flex-1"
            />
          </span>
          <InputSlot $size="2xl" $kind="box">
            <Button $size="sm">Copy</Button>
          </InputSlot>
        </InputGroup>
      </Example>

      <Example
        title="Button groups in slots"
        description="A button group in a box slot is as tall as the slot, like a single button, so its buttons are as far from the top as from the end of the field. Icon buttons stay square, also next to a button with text, and a joined group keeps its inner corners square. In a right-to-left field, the group moves to the left."
        code={`
          <InputGroup $rounded="3xl" $p={3}>
            <Input aria-label="Message" />
            <InputSlot $kind="box" $size="2xl">
              <ButtonGroup aria-label="Message actions" $p="none" $gap="md">
                <Button $size="sm" aria-label="Dictate">…</Button>
                <Button $size="sm" aria-label="Send">…</Button>
              </ButtonGroup>
            </InputSlot>
          </InputGroup>
          <InputGroup>
            <Input aria-label="Invite link" readOnly />
            <InputSlot $kind="box" $size="2xl">
              <ButtonGroup aria-label="Link" $p="none" $gap={0} $layer>
                <Button $size="sm" aria-label="Open link">…</Button>
                <ButtonSeparator />
                <Button $size="sm">
                  <ButtonSlot><IconShare2 aria-hidden /></ButtonSlot>
                  Share
                </Button>
              </ButtonGroup>
            </InputSlot>
          </InputGroup>
        `}
      >
        <div className="flex w-full flex-col gap-2">
          <MessageComposer />
          <InputGroup>
            <Input
              aria-label="Invite link"
              defaultValue="ariakit.com/invite/7f3k2"
              readOnly
            />
            <InputSlot $size="2xl" $kind="box">
              <ButtonGroup aria-label="Link" $p="none" $gap={0} $layer>
                <Button $size="sm" aria-label="Open link">
                  <ButtonSlot>
                    <IconExternalLink aria-hidden />
                  </ButtonSlot>
                </Button>
                <ButtonSeparator />
                <Button $size="sm">
                  <ButtonSlot>
                    <IconShare2 aria-hidden />
                  </ButtonSlot>
                  Share
                </Button>
              </ButtonGroup>
            </InputSlot>
          </InputGroup>
          <div dir="rtl" lang="ar">
            <MessageComposer labels={arabicComposerLabels} />
          </div>
        </div>
      </Example>

      <Example
        title="Search trigger"
        description="A button that looks like an empty field, to open a search dialog. The label uses the inputPlaceholder recipe."
        code={`
          <Input render={<button type="button" />}>
            <InputSlot><IconSearch aria-hidden /></InputSlot>
            <Text>Search docs</Text>
            <InputSlot $kind="text"><Kbd aria-hidden>⌘K</Kbd></InputSlot>
          </Input>
        `}
      >
        <Input render={<button type="button" />} className="text-start">
          <InputSlot className="ak-ink-60">
            <IconSearch aria-hidden />
          </InputSlot>
          <Text {...inputPlaceholder.jsx({ className: "flex-1 truncate" })}>
            Search docs
          </Text>
          <InputSlot $kind="text">
            <Kbd aria-hidden>⌘K</Kbd>
          </InputSlot>
        </Input>
      </Example>

      <Example
        title="Inline form with submit button"
        description="A field beside a submit button, with both centered to show their intrinsic heights."
        code={`
          <Input type="email" />
          <Button type="submit" $layer="brand">Subscribe</Button>
        `}
      >
        <form
          className="flex w-full items-center gap-2"
          onSubmit={(event) => event.preventDefault()}
        >
          <Input
            type="email"
            aria-label="Newsletter email"
            placeholder="you@example.com"
            className="min-w-0 flex-1"
          />
          <Button type="submit" $layer="brand">
            Subscribe
          </Button>
        </form>
      </Example>

      <Example
        title="Control sizes"
        description="Each field shares its font size and padding with the button beside it. The real border adds to the field height."
        code={`
          <Input $size="sm" />
          <Button $size="sm" $lightnessPush>Save</Button>
        `}
      >
        <div className="grid w-full gap-3">
          {(["xs", "sm", "md", "lg", "xl"] as const).map((size) => (
            <div key={size} className="flex items-center gap-2">
              <Input
                $size={size}
                aria-label={`${size} field`}
                placeholder={`${size} field`}
                className="w-0 min-w-0 flex-1"
              />
              <Button $size={size} $lightnessPush aria-label={`Save ${size}`}>
                Save
              </Button>
            </div>
          ))}
        </div>
      </Example>

      <Example
        title="On a brand layer"
        description="The field separates from a saturated brand surface, and its edge and placeholder adapt to it."
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <Input />
          </Frame>
        `}
      >
        <Frame $layer="brand" $rounded="xl" $p={4} className="grid w-full">
          <Input aria-label="Invite email" placeholder="teammate@example.com" />
        </Frame>
      </Example>

      <Example
        title="On a tinted layer"
        description="Fields and select fields lighten to white on a light tinted surface instead of a brighter tint of it. A disabled field matches the surface."
        code={`
          <Frame $hue="blue" $chroma="balanced" $rounded="xl" $p={4}>
            <Input />
            <Input disabled />
            <ComboboxProvider>
              <ComboboxSelect $kind="field" />
              <ComboboxPopover>…</ComboboxPopover>
            </ComboboxProvider>
          </Frame>
        `}
      >
        <Frame
          $hue="blue"
          $chroma="balanced"
          $rounded="xl"
          $p={4}
          className="grid w-full gap-3"
        >
          <Input aria-label="Workspace name" placeholder="Acme Inc." />
          <Input
            aria-label="Workspace URL"
            placeholder="acme.example.com"
            disabled
          />
          <ComboboxProvider defaultSelectedValue="Owner">
            <ComboboxSelect $kind="field" aria-label="Workspace role" />
            <ComboboxPopover unmountOnHide>
              <ComboboxItem value="Owner" checkmark="before" />
              <ComboboxItem value="Member" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </Frame>
      </Example>

      <Example
        title="Field with help popup"
        description="A help button opens a note beside the field. Clicking the note keeps focus out of the input."
        code={`
          <PopoverProvider>
            <InputGroup>
              <Input aria-label="Contact email" />
              <InputSlot $kind="box" $size="2xl">
                <PopoverDisclosure $size="sm">Email help</PopoverDisclosure>
              </InputSlot>
              <Popover portal role="note" focusable={false} autoFocusOnShow={false}>
                Use the email address where you want to receive updates.
              </Popover>
            </InputGroup>
          </PopoverProvider>
        `}
      >
        <PopoverProvider>
          <InputGroup>
            <Input aria-label="Contact email" placeholder="you@example.com" />
            <InputSlot $size="2xl" $kind="box">
              <PopoverDisclosure $size="sm">Email help</PopoverDisclosure>
            </InputSlot>
            <Popover
              portal
              role="note"
              focusable={false}
              autoFocusOnShow={false}
              className="max-w-64"
            >
              Use the email address where you want to receive updates.
            </Popover>
          </InputGroup>
        </PopoverProvider>
      </Example>

      <Example
        title="Grouped native fields"
        description="A textarea and a select each share one focus ring with their group."
        code={`
          <InputGroup>
            <Text>Note</Text>
            <textarea aria-label="Delivery notes" rows={2} />
          </InputGroup>
          <InputGroup>
            <Text>Ship</Text>
            <select aria-label="Delivery speed">
              <option>Standard</option>
              <option>Express</option>
            </select>
          </InputGroup>
        `}
      >
        <div className="grid w-full gap-3">
          <InputGroup>
            <Text>Note</Text>
            <textarea
              aria-label="Delivery notes"
              rows={2}
              placeholder="Leave the package at the front desk."
              className="min-w-0 flex-1 resize-y"
            />
          </InputGroup>
          <InputGroup>
            <Text>Ship</Text>
            <select aria-label="Delivery speed" className="min-w-0 flex-1">
              <option>Standard</option>
              <option>Express</option>
            </select>
          </InputGroup>
        </div>
      </Example>
      <Example
        title="Field with leading reset button"
        description="A native reset button keeps its own focus. Clicking the group padding focuses the text field."
        code={`
          <form>
            <InputGroup>
              <input type="reset" value="Clear" tabIndex={0} />
              <Input aria-label="Draft message" />
            </InputGroup>
          </form>
        `}
      >
        <form className="w-full">
          <InputGroup>
            <input
              type="reset"
              value="Clear"
              tabIndex={0}
              className="cursor-pointer"
            />
            <Input aria-label="Draft message" placeholder="Write a message" />
          </InputGroup>
        </form>
      </Example>
      <Example
        title="Compact fields"
        description="A container sets smaller field gaps for the fields in it. The label, the field, and the hint below it use the smaller gap, and so does the space beside the label of a horizontal field."
        code={`
          <div className="[--field-gap:--spacing(0.5)] [--field-column-gap:--spacing(1)]">
            <InputField>
              <InputLabel />
              <InputFieldContent>
                <Input />
                <InputDescription />
              </InputFieldContent>
            </InputField>
            <InputField $orientation="horizontal">
              <InputLabel />
              <InputFieldContent>
                <Input />
              </InputFieldContent>
            </InputField>
          </div>
        `}
      >
        <div className="grid w-full gap-4 [--field-column-gap:--spacing(1)] [--field-gap:--spacing(0.5)]">
          <InputField>
            <InputLabel htmlFor="input-compact-city">City</InputLabel>
            <InputFieldContent>
              <Input
                id="input-compact-city"
                defaultValue="London"
                aria-describedby="input-compact-city-hint"
              />
              <InputDescription id="input-compact-city-hint">
                Shown on invoices.
              </InputDescription>
            </InputFieldContent>
          </InputField>
          <InputField $orientation="horizontal">
            <InputLabel htmlFor="input-compact-postcode">Postcode</InputLabel>
            <InputFieldContent>
              <Input id="input-compact-postcode" defaultValue="SW1A 1AA" />
            </InputFieldContent>
          </InputField>
        </div>
      </Example>
      <Example
        title="Field grid in a row"
        description="A field grid in a flex row fills the row, and its horizontal fields share a label column. A heading takes a full row, and a field in a fieldset uses its own columns."
        code={`
          <div className="flex">
            <InputFieldGrid>
              <h3>Billing details for invoices</h3>
              <InputField $orientation="horizontal">…</InputField>
              <fieldset>
                <legend>Contact</legend>
                <InputField $orientation="horizontal">…</InputField>
              </fieldset>
            </InputFieldGrid>
          </div>
        `}
      >
        <div className="flex w-full">
          <InputFieldGrid className="gap-y-4">
            <Text render={<h3 />} className="font-medium">
              Billing details for invoices
            </Text>
            <InputField $orientation="horizontal">
              <InputLabel htmlFor="input-grid-name">Name</InputLabel>
              <InputFieldContent>
                <Input id="input-grid-name" defaultValue="Marta Oliveira" />
              </InputFieldContent>
            </InputField>
            <fieldset className="grid gap-2">
              <Text render={<legend />} $size="sm" $ink={70}>
                Contact
              </Text>
              <InputField $orientation="horizontal">
                <InputLabel htmlFor="input-grid-email">Email</InputLabel>
                <InputFieldContent>
                  <Input
                    id="input-grid-email"
                    type="email"
                    defaultValue="marta@example.com"
                  />
                </InputFieldContent>
              </InputField>
            </fieldset>
          </InputFieldGrid>
        </div>
      </Example>

      <Example
        title="Labels beside leading slots"
        description="Each label of a horizontal field lines up with the text of its control, also when the control starts with an icon, an avatar, or an arrow, and with a hint or an error below it."
        code={`
          <InputFieldGrid>
            <ComboboxField $orientation="horizontal">
              <ComboboxSelectLabel>Status</ComboboxSelectLabel>
              <ComboboxFieldContent>
                <ComboboxSelect icon={<IconCircleDot aria-hidden />} />
                <ComboboxDescription>…</ComboboxDescription>
              </ComboboxFieldContent>
            </ComboboxField>
          </InputFieldGrid>
        `}
      >
        <InputFieldGrid className="gap-y-4">
          <InputField $orientation="horizontal">
            <InputLabel htmlFor="input-leading-title">Title</InputLabel>
            <InputFieldContent>
              <Input id="input-leading-title" defaultValue="Summer menu" />
            </InputFieldContent>
          </InputField>
          <InputField $orientation="horizontal">
            <InputLabel htmlFor="input-leading-place">Place</InputLabel>
            <InputFieldContent>
              <InputGroup>
                <InputSlot aria-hidden>
                  <IconMapPin />
                </InputSlot>
                <Input
                  id="input-leading-place"
                  aria-invalid
                  aria-describedby="input-leading-place-error"
                />
              </InputGroup>
              <InputError id="input-leading-place-error">
                Enter a place.
              </InputError>
            </InputFieldContent>
          </InputField>
          <InputField $orientation="horizontal">
            <InputLabel htmlFor="input-leading-guest">Guest</InputLabel>
            <InputFieldContent>
              <InputGroup>
                <InputSlot $kind="box" aria-hidden>
                  <Avatar>LO</Avatar>
                </InputSlot>
                <Input id="input-leading-guest" defaultValue="Lina Osei" />
              </InputGroup>
            </InputFieldContent>
          </InputField>
          <LeadingSlotSelect label="Priority" values={["High", "Low"]} />
          <LeadingSlotSelect
            label="Status"
            values={["In progress", "Done"]}
            icon={<IconCircleDot aria-hidden />}
            hint="Everybody can change it."
          />
          <LeadingSlotSelect
            label="Color"
            values={["Blue", "Green"]}
            chevron="before"
          />
        </InputFieldGrid>
      </Example>

      {/*
       * https://github.com/ariakit/ariakit/pull/8185#discussion_r4421623470
       */}
      <Example
        title="Disabled group slots"
        description="While the input of a group is disabled, colored slots and images in the group fade, like the slots of any disabled control. The slots of an enabled action button do not fade."
        code={`
          <InputGroup>
            <InputSlot $size="xl" $layer="brand" $mix={20}>
              <IconLock aria-hidden />
            </InputSlot>
            <InputSlot $kind="box"><Avatar><AvatarImage src={picture} /></Avatar></InputSlot>
            <Input disabled />
            <InputSlot $kind="box" $size="2xl">
              <Button $size="sm">
                <ButtonSlot $size="xl" $layer="brand" $mix={20}>
                  <IconSearch aria-hidden />
                </ButtonSlot>
                <ButtonSlot $kind="box">
                  <Avatar>
                    <AvatarImage src={picture} />
                  </Avatar>
                </ButtonSlot>
                Find
              </Button>
            </InputSlot>
          </InputGroup>
        `}
      >
        <InputGroup>
          <InputSlot $size="xl" $layer="brand" $mix={20}>
            <IconLock aria-hidden />
          </InputSlot>
          <InputSlot $kind="box">
            <Avatar>
              <AvatarImage src={avatarImage} />
            </Avatar>
          </InputSlot>
          <Input aria-label="Owner" defaultValue="marta" disabled />
          <InputSlot $size="2xl" $kind="box">
            <Button $size="sm">
              <ButtonSlot $size="xl" $layer="brand" $mix={20}>
                <IconSearch aria-hidden />
              </ButtonSlot>
              <ButtonSlot $kind="box">
                <Avatar>
                  <AvatarImage src={avatarImage} />
                </Avatar>
              </ButtonSlot>
              Find
            </Button>
          </InputSlot>
        </InputGroup>
      </Example>

      <Example
        title="Tint and solid badges in box slots"
        description="A badge fills a box slot in the input group, with the same space at the end and at the top."
        code={`
          <InputGroup>
            <Input aria-label="Coupon" />
            <InputSlot $kind="box">
              <Badge $layer="success">Save 20%</Badge>
            </InputSlot>
          </InputGroup>
          <InputGroup>
            <Input aria-label="Messages" />
            <InputSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </InputSlot>
          </InputGroup>
        `}
      >
        <div className="flex w-full flex-col gap-2">
          <InputGroup>
            <Input aria-label="Coupon" />
            <InputSlot $kind="box">
              <Badge $layer="success">Save 20%</Badge>
            </InputSlot>
          </InputGroup>
          <InputGroup>
            <Input aria-label="Messages" />
            <InputSlot $kind="box">
              <Badge $kind="solid" $round>
                3
              </Badge>
            </InputSlot>
          </InputGroup>
        </div>
      </Example>
    </ExampleGrid>
  );
}
