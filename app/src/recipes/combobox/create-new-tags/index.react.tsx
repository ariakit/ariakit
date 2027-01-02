import { PopoverAnchor } from "@ariakit/react";
import {
  Button,
  ButtonLabel,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Input,
  InputDescription,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  Tag,
  TagControl,
  TagInput,
  TagLabel,
  TagList,
  TagProvider,
} from "@ariakit/ui/components/tag.ariakit.react";
import { IconPlus } from "@tabler/icons-react";
import { matchSorter, rankings } from "match-sorter";
import { useId, useState } from "react";
import { getPhoto } from "../../photos.ts";

interface Keyword {
  name: string;
  posts: number;
}

const popularKeywords: Keyword[] = [
  { name: "travel", posts: 214 },
  { name: "photography", posts: 187 },
  { name: "food", posts: 162 },
  { name: "slow travel", posts: 58 },
  { name: "portugal", posts: 41 },
  { name: "trains", posts: 29 },
  { name: "packing", posts: 17 },
  { name: "sketching", posts: 12 },
];

const MAX = 5;

/** Writes a keyword in one form, so that Trains and trains are the same. */
function normalize(text: string) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

export default function Example() {
  const hintId = useId();
  const [keywords, setKeywords] = useState(["travel", "coast"]);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);

  const full = keywords.length >= MAX;
  const newKeyword = normalize(value);
  const exists = keywords.includes(newKeyword);
  const suggestions = popularKeywords.filter(
    (keyword) => !keywords.includes(keyword.name),
  );
  // For a keyword that is already there, Enter must not add a similar one.
  const matches = exists
    ? []
    : matchSorter(suggestions, newKeyword, {
        keys: ["name"],
        // With looser matches, Enter would add sketching for the new keyword
        // ski.
        threshold: rankings.WORD_STARTS_WITH,
        // The most popular keywords stay first.
        baseSort: (a, b) => a.index - b.index,
      });
  const canCreate =
    newKeyword !== "" &&
    !exists &&
    !matches.some((keyword) => keyword.name === newKeyword);

  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={4}
      render={
        <form
          aria-label="New post"
          onSubmit={(event) => event.preventDefault()}
        />
      }
      className="grid w-[26rem] max-w-full gap-5 shadow-lg"
    >
      <Frame
        $p="none"
        render={
          <img
            {...getPhoto("1507525428034-b723cf961d3e", 384, 160)}
            alt="Waves on a wide beach at sunrise"
          />
        }
        className="h-40 w-full object-cover"
      />
      <div className="grid gap-1">
        <Input
          aria-label="Title"
          defaultValue="Three days on the slow coast"
          $lighten={false}
          $border={false}
          $p={1}
          $px="sm"
          // The text lines up with the rest, and the focus ring has room.
          className="-m-1 max-w-none text-xl font-semibold"
        />
        <p className="ak-ink-70 text-sm">
          The train follows the water for two hours. Sit on the left.
        </p>
      </div>
      <TagProvider
        value={value}
        setValue={setValue}
        values={keywords}
        setValues={(values) => {
          const names = values.map(normalize).filter(Boolean);
          setKeywords([...new Set(names)].slice(0, MAX));
        }}
      >
        <ComboboxProvider
          open={open && !full && (canCreate || matches.length > 0)}
          setOpen={setOpen}
        >
          <ComboboxField>
            <TagLabel>Keywords</TagLabel>
            {/* The anchor makes the popup as wide as the whole field. */}
            <TagControl render={<PopoverAnchor />}>
              <TagList>
                {keywords.map((keyword) => (
                  <Tag key={keyword} value={keyword} />
                ))}
              </TagList>
              <ComboboxInput
                autoSelect
                placeholder={full ? "" : "Add a keyword"}
                // A pasted keyword can be the last one while a text is still in
                // the field, and people can finish or delete that text.
                readOnly={full && !value}
                aria-describedby={hintId}
                onKeyDown={(event) => {
                  // Enter takes an option. Without one, it doesn't publish the
                  // post with a text that is no keyword yet.
                  if (event.key === "Enter" && value) {
                    event.preventDefault();
                  }
                }}
                // A keyword can have spaces, so only a comma or a new line ends
                // it.
                render={<TagInput delimiter={/[,\n]/} />}
              />
            </TagControl>
            <InputDescription id={hintId} role="status">
              {full
                ? "That’s the limit. Remove a keyword to add another one."
                : `${keywords.length} of ${MAX}, separated by commas.`}
            </InputDescription>
          </ComboboxField>
          <ComboboxPopover aria-label="Keywords">
            {matches.map((keyword) => (
              <ComboboxItem key={keyword.name} value={keyword.name}>
                <ComboboxItemLabel $grow>{keyword.name}</ComboboxItemLabel>
                <ComboboxItemSlot $kind="text" $ink={60}>
                  {keyword.posts} posts
                </ComboboxItemSlot>
              </ComboboxItem>
            ))}
            {canCreate && (
              <ComboboxItem value={newKeyword} icon={<IconPlus aria-hidden />}>
                <ComboboxItemLabel>Create “{newKeyword}”</ComboboxItemLabel>
              </ComboboxItem>
            )}
          </ComboboxPopover>
        </ComboboxProvider>
      </TagProvider>
      <Button type="submit" $layer="brand">
        <ButtonLabel>Publish</ButtonLabel>
      </Button>
    </Frame>
  );
}
