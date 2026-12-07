import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { RollingNumber } from "@ariakit/ui/components/rolling-number.ariakit.react";
import {
  SlotFrame,
  SlotFrameContent,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { HeadphonesIcon, MinusIcon, PlusIcon } from "lucide-react";
import { useState } from "react";

const MAX_QUANTITY = 12;

const languages = {
  en: {
    name: "English",
    dir: "ltr",
    locales: "en-US",
    format: { style: "currency", currency: "USD" },
    // Cents keep the total exact.
    priceInCents: 7999,
    text: {
      title: "Your bag",
      language: "Language",
      product: "Wireless headphones",
      color: "Black",
      quantity: "Quantity",
      decrease: "Decrease quantity",
      increase: "Increase quantity",
      shipping: "Shipping",
      free: "Free",
      total: "Total",
    },
  },
  ar: {
    name: "العربية",
    dir: "rtl",
    locales: "ar-EG",
    format: { style: "currency", currency: "EGP" },
    priceInCents: 124_950,
    text: {
      title: "سلة التسوق",
      language: "اللغة",
      product: "سماعات لاسلكية",
      color: "أسود",
      quantity: "الكمية",
      decrease: "تقليل الكمية",
      increase: "زيادة الكمية",
      shipping: "الشحن",
      free: "مجاني",
      total: "الإجمالي",
    },
  },
} as const;

type Language = keyof typeof languages;

function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(languages, value);
}

/** Reads a whole number typed with Western or Arabic-Indic digits. */
function parseQuantity(text: string) {
  // The Arabic-Indic digits ٠ to ٩ are U+0660 to U+0669.
  const digits = text
    .trim()
    .replace(/[٠-٩]/g, (digit) => `${digit.charCodeAt(0) - 0x660}`);
  if (!/^\d+$/.test(digits)) return null;
  return Number(digits);
}

export default function Example() {
  const [language, setLanguage] = useState<Language>("en");
  const [quantity, setQuantity] = useState(1);
  // The text in the quantity field while people type, which can be empty or out
  // of range for a moment.
  const [draft, setDraft] = useState<string | null>(null);
  const { dir, locales, format, priceInCents, text } = languages[language];
  const unitPrice = new Intl.NumberFormat(locales, format).format(
    priceInCents / 100,
  );

  const changeQuantity = (value: number) => {
    setQuantity(value);
    setDraft(null);
  };

  return (
    <Frame
      dir={dir}
      lang={language}
      $lighten
      $rounded="2xl"
      $border
      $p={5}
      className="grid w-md max-w-full gap-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text $weight="semibold">{text.title}</Text>
        <RadioGroup
          aria-label={text.language}
          value={language}
          setValue={(value) => {
            if (!isLanguage(value)) return;
            setLanguage(value);
          }}
          $kind="segmented"
          $size="sm"
          $rounded="full"
        >
          {Object.entries(languages).map(([value, { name }]) => (
            <RadioCard key={value} value={value} lang={value} $kind="segmented">
              <RadioCardLabel>{name}</RadioCardLabel>
            </RadioCard>
          ))}
          <Glider />
        </RadioGroup>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* The radius of the row sets the radius of the picture. */}
        <SlotFrame $p="none" $rounded="xl" className="min-w-0 flex-1">
          <SlotFrameSlot
            aria-hidden
            $layer="brand"
            $mix={15}
            $size="xl"
            $rowSpan={2}
          >
            <HeadphonesIcon />
          </SlotFrameSlot>
          <SlotFrameContent>
            <SlotFrameText $weight="medium">{text.product}</SlotFrameText>
            <SlotFrameText $size="sm" $ink={70}>
              {text.color} · {unitPrice}
            </SlotFrameText>
          </SlotFrameContent>
        </SlotFrame>
        <InputGroup $rounded="full" className="w-32">
          <InputSlot $size="2xl">
            <Button
              aria-label={text.decrease}
              $size="sm"
              $rounded="full"
              disabled={quantity <= 1}
              accessibleWhenDisabled
              onClick={() => changeQuantity(quantity - 1)}
            >
              <ButtonSlot>
                <MinusIcon />
              </ButtonSlot>
            </Button>
          </InputSlot>
          <Input
            aria-label={text.quantity}
            inputMode="numeric"
            value={draft ?? quantity.toLocaleString(locales)}
            onChange={(event) => {
              setDraft(event.currentTarget.value);
              const value = parseQuantity(event.currentTarget.value);
              if (value == null) return;
              if (value < 1) return;
              if (value > MAX_QUANTITY) return;
              setQuantity(value);
            }}
            onBlur={() => setDraft(null)}
            className="text-center"
          />
          <InputSlot $size="2xl">
            <Button
              aria-label={text.increase}
              $size="sm"
              $rounded="full"
              disabled={quantity >= MAX_QUANTITY}
              accessibleWhenDisabled
              onClick={() => changeQuantity(quantity + 1)}
            >
              <ButtonSlot>
                <PlusIcon />
              </ButtonSlot>
            </Button>
          </InputSlot>
        </InputGroup>
      </div>
      <Frame
        $cover
        $darken={0.5}
        $divide="inherit"
        render={<dl />}
        className="grid gap-1.5"
      >
        <div className="flex justify-between gap-4">
          <Text render={<dt />} $ink={70}>
            {text.shipping}
          </Text>
          <dd>{text.free}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <Text render={<dt />} $ink={70}>
            {text.total}
          </Text>
          <Text render={<dd />} $weight="semibold" className="text-2xl">
            <RollingNumber
              value={(priceInCents * quantity) / 100}
              format={format}
              locales={locales}
            />
          </Text>
        </div>
      </Frame>
    </Frame>
  );
}
