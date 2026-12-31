import * as ak from "@ariakit/react";
import {
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxLabel,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Input,
  InputField,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  keepPreviousData,
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { LoaderCircleIcon, MapPinIcon, SearchIcon } from "lucide-react";
import { matchSorter, rankings } from "match-sorter";
import { useEffect, useId, useState } from "react";
import { searchAddresses } from "./addresses.ts";
import type { Address } from "./addresses.ts";

const MIN_LENGTH = 2;

/** Returns the value once it stays the same for a moment. */
function useDebouncedValue(value: string, delay: number) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

interface AddressSearchProps {
  onSelect: (address: Address) => void;
}

function AddressSearch({ onSelect }: AddressSearchProps) {
  // Only the text that a person typed. A choice also writes its street into the
  // field, and that is no new search.
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const query = useDebouncedValue(text, 200);
  const enabled = text.length >= MIN_LENGTH && query.length >= MIN_LENGTH;
  const {
    data = [],
    isFetching,
    isError,
  } = useQuery({
    queryKey: ["addresses", query],
    queryFn: ({ signal }) => searchAddresses(query, signal),
    enabled,
    placeholderData: keepPreviousData,
  });
  const loading = enabled && (isFetching || text !== query);

  const getMatches = () => {
    if (!enabled) return [];
    if (!loading) return data;
    // The last results that still match stay until the next ones arrive, so the
    // popup doesn't close and open again for each letter.
    return matchSorter(data, text, {
      // The same texts that the server searches.
      keys: [({ street, city }) => `${street} ${city}`, "postcode"],
      threshold: rankings.CONTAINS,
    });
  };
  const matches = getMatches();

  const getStatus = () => {
    if (!enabled) return "";
    if (isError) return "The search failed. Type the address below.";
    if (loading) return "Searching…";
    if (matches.length === 0) return "No addresses found";
    if (matches.length === 1) return "1 address found";
    return `${matches.length} addresses found`;
  };

  return (
    <ComboboxProvider
      // The popup waits for its first results.
      open={open && matches.length > 0}
      setOpen={setOpen}
    >
      <ComboboxField>
        <ComboboxLabel>Find your address</ComboboxLabel>
        {/* The popup is as wide as the whole field, with its icons. */}
        <InputGroup render={<ak.PopoverAnchor />}>
          <InputSlot aria-hidden $ink={60}>
            <SearchIcon />
          </InputSlot>
          <ComboboxInput
            // The popup opens some time after the last letter, and without
            // "always", no option would be active then.
            autoSelect="always"
            showMinLength={MIN_LENGTH}
            onChange={(event) => setText(event.target.value.trim())}
            // Results that arrive after a person left the field stay closed.
            onBlur={() => {
              if (!matches.length) {
                setOpen(false);
              }
            }}
            placeholder="Street, city, or postcode"
          />
          {/* The slot is always there, so the text doesn't move. */}
          <InputSlot aria-hidden $ink={60}>
            {loading && (
              <LoaderCircleIcon className="motion-safe:animate-spin" />
            )}
          </InputSlot>
        </InputGroup>
        <p role="status" className="ak-ink-70 min-h-lh text-sm">
          {getStatus()}
        </p>
      </ComboboxField>
      <ComboboxPopover aria-label="Addresses" aria-busy={loading}>
        {matches.map((address) => (
          <ComboboxItem
            key={address.id}
            value={address.street}
            onClick={() => {
              setText("");
              onSelect(address);
            }}
          >
            <ComboboxItemSlot aria-hidden $ink={60}>
              <MapPinIcon />
            </ComboboxItemSlot>
            <ComboboxItemContent>
              <ComboboxItemLabel>{address.street}</ComboboxItemLabel>
              <ComboboxItemDescription>
                {address.city}, {address.postcode}
              </ComboboxItemDescription>
            </ComboboxItemContent>
          </ComboboxItem>
        ))}
      </ComboboxPopover>
    </ComboboxProvider>
  );
}

const fields = [
  { key: "street", label: "Street", autoComplete: "address-line1" },
  { key: "city", label: "City", autoComplete: "address-level2" },
  { key: "postcode", label: "Postcode", autoComplete: "postal-code" },
] as const;

export default function Example() {
  const id = useId();
  const [queryClient] = useState(() => new QueryClient());
  const [address, setAddress] = useState({
    street: "",
    city: "",
    postcode: "",
  });
  return (
    <QueryClientProvider client={queryClient}>
      <Frame
        $lighten
        $border
        $rounded="3xl"
        $p={5}
        render={<form aria-label="Shipping address" />}
        className="grid w-96 max-w-full gap-4 shadow-lg"
      >
        <p className="text-lg font-semibold">Where should we send it?</p>
        <AddressSearch onSelect={setAddress} />
        <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4">
          {fields.map(({ key, label, autoComplete }) => (
            <InputField key={key} className="first:col-span-full">
              <InputLabel htmlFor={`${id}-${key}`}>{label}</InputLabel>
              <Input
                id={`${id}-${key}`}
                autoComplete={autoComplete}
                value={address[key]}
                onChange={(event) =>
                  setAddress({ ...address, [key]: event.target.value })
                }
              />
            </InputField>
          ))}
        </div>
      </Frame>
    </QueryClientProvider>
  );
}
