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
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Input,
  InputField,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import {
  Tag,
  TagControl,
  TagInput,
  TagLabel,
  TagList,
  TagProvider,
  TagSlot,
  TagText,
} from "@ariakit/ui/components/tag.ariakit.react";
import type {
  TagControlProps,
  TagProps,
} from "@ariakit/ui/components/tag.ariakit.react";
import { IconFileText, IconFilter2, IconX } from "@tabler/icons-react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

// A local image, so the screenshots never wait on the network.
const avatarImage =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%23f59e0b'/%3E%3Ccircle cx='20' cy='16' r='7' fill='%23fff7ed'/%3E%3Cpath d='M6 40c2-9 7-13 14-13s12 4 14 13z' fill='%23fff7ed'/%3E%3C/svg%3E";

interface TagFieldProps extends TagControlProps {
  /** Leave it out when the field has its label at the start. */
  label?: string;
  defaultValues: string[];
  getTagProps?: (value: string) => Partial<TagProps>;
}

function TagField({
  label,
  defaultValues,
  getTagProps,
  ...props
}: TagFieldProps) {
  const [values, setValues] = useState(defaultValues);
  return (
    <TagProvider values={values} setValues={setValues}>
      {label && <TagLabel>{label}</TagLabel>}
      <TagControl {...props}>
        <TagList>
          {values.map((value) => (
            <Tag key={value} value={value} {...getTagProps?.(value)} />
          ))}
        </TagList>
        <TagInput delimiter="," />
      </TagControl>
    </TagProvider>
  );
}

export default function TagExamples() {
  return (
    <ExampleGrid>
      <Example
        stretch
        title="Default"
        description="The space around the tags is the same as the space between them, and their corners follow the corners of the field."
        code={`
          <TagControl>
            <TagList>
              <Tag value="travel" />
              …
            </TagList>
            <TagInput />
          </TagControl>
        `}
      >
        <InputField>
          <TagField label="Keywords" defaultValues={["travel", "coast"]} />
        </InputField>
      </Example>

      <Example
        stretch
        title="Avatars"
        description="An avatar in a box slot has the same space above, below, and beside it."
        code={`
          <Tag>
            <TagSlot $kind="box">
              <Avatar>…</Avatar>
            </TagSlot>
            <TagText>…</TagText>
          </Tag>
        `}
      >
        <InputField>
          <TagField
            label="Recipients"
            defaultValues={["Maya Chen", "Omar Reyes"]}
            getTagProps={(value) => ({
              children: (
                <>
                  <TagSlot $kind="box">
                    <Avatar>
                      <AvatarImage src={avatarImage} alt="" />
                    </Avatar>
                  </TagSlot>
                  <TagText>{value}</TagText>
                </>
              ),
            })}
          />
        </InputField>
      </Example>

      <Example
        stretch
        title="Square parts"
        description="The corners of the avatar and of a mark with a fill follow the corners of the tag, with the same space around both."
        code={`
          <Tag remove={{ $lightnessOffset: true, children: <IconX aria-hidden /> }}>
            <TagSlot $kind="box">
              <Avatar $rounded="md" $forceRounded={false}>…</Avatar>
            </TagSlot>
            <TagText>…</TagText>
          </Tag>
        `}
      >
        <InputField>
          <TagField
            label="Guests"
            // The card around the field would make its corners too small to
            // see.
            $rounded="xl"
            $forceRounded
            defaultValues={["Maya Chen", "Omar Reyes"]}
            getTagProps={(value) => ({
              remove: {
                $lightnessOffset: true,
                children: <IconX aria-hidden />,
              },
              children: (
                <>
                  <TagSlot $kind="box">
                    <Avatar $rounded="md" $forceRounded={false}>
                      <AvatarImage src={avatarImage} alt="" />
                    </Avatar>
                  </TagSlot>
                  <TagText>{value}</TagText>
                </>
              ),
            })}
          />
        </InputField>
      </Example>

      <Example
        stretch
        title="Colors"
        description="A tag with a layer color has a tint. With focus, it has the same brand color and plain text as the other tags."
        code={`
          <Tag $layer="success" />
        `}
      >
        <InputField>
          <TagField
            label="Checks"
            defaultValues={["passed", "skipped", "failed"]}
            getTagProps={(value) => ({
              $layer:
                value === "passed"
                  ? "success"
                  : value === "failed"
                    ? "danger"
                    : undefined,
            })}
          />
        </InputField>
      </Example>

      <Example
        stretch
        title="Start slot on two lines"
        description="The icon stays beside the first line, and the tags of the second line start below the first tag."
        code={`
          <TagControl start={<InputSlot>…</InputSlot>}>…</TagControl>
        `}
      >
        <InputField className="w-64">
          <TagField
            label="Filters"
            defaultValues={["open", "in progress", "design", "docs"]}
            start={
              <InputSlot aria-hidden $ink={60}>
                <IconFilter2 />
              </InputSlot>
            }
          />
        </InputField>
      </Example>

      <Example
        stretch
        title="Value longer than the field"
        description="The text ends with an ellipsis, and the mark that removes the tag stays in view."
        code={`
          <Tag value="…" />
        `}
      >
        <InputField className="w-64">
          <TagField
            label="Addresses"
            defaultValues={["customer.support.and.returns@example.com"]}
          />
        </InputField>
      </Example>

      <Example
        stretch
        title="Without the mark"
        description="The keys still remove the tag."
        code={`
          <Tag remove={false}>
            <TagSlot><IconFileText aria-hidden /></TagSlot>
            <TagText>…</TagText>
          </Tag>
        `}
      >
        <InputField>
          <TagField
            label="Files"
            defaultValues={["notes.md", "budget.csv"]}
            getTagProps={(value) => ({
              remove: false,
              children: (
                <>
                  <TagSlot aria-hidden>
                    <IconFileText />
                  </TagSlot>
                  <TagText>{value}</TagText>
                </>
              ),
            })}
          />
        </InputField>
      </Example>

      <Example
        stretch
        title="Covered rows"
        description="A tag field and an input that cover the rows of a frame reach both of its sides, and their text starts at the same place. The tags are pills, because the field has no corners to follow."
        code={`
          <Frame $p={3} $border>
            <TagControl $cover $p={3} $border={false} $divide="inherit">
              <TagList>
                <Tag $rounded="full" $forceRounded />
              </TagList>
              <TagInput />
            </TagControl>
            <Input $cover $p={3} $border={false} />
          </Frame>
        `}
      >
        <Frame
          $border
          $rounded="xl"
          $p={3}
          role="group"
          aria-label="Playlist"
          className="flex flex-col"
        >
          <TagField
            $cover
            $p={3}
            $border={false}
            $divide="inherit"
            defaultValues={["quiet"]}
            getTagProps={() => ({ $rounded: "full", $forceRounded: true })}
            start={
              <InputSlot $kind="text">
                <TagLabel>Mood</TagLabel>
              </InputSlot>
            }
          />
          <Input
            $cover
            $p={3}
            $border={false}
            aria-label="Name"
            defaultValue="Rainy mornings"
          />
        </Frame>
      </Example>
    </ExampleGrid>
  );
}
