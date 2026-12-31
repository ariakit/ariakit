import * as ak from "@ariakit/react";
import {
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxLabel,
  ComboboxList,
  ComboboxPopover,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import type { LucideIcon } from "lucide-react";
import {
  CreditCardIcon,
  DownloadIcon,
  KeyRoundIcon,
  ReceiptTextIcon,
  SearchIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import { matchSorter, rankings } from "match-sorter";
import type { ComponentPropsWithoutRef } from "react";
import { forwardRef, useDeferredValue, useMemo, useState } from "react";

interface Article {
  id: string;
  title: string;
  topic: string;
  text: string;
  icon: LucideIcon;
}

const articles: Article[] = [
  {
    id: "reset-password",
    title: "Reset your password",
    topic: "Account",
    text: "Choose Forgot password on the sign-in page. The link that we send you works for one hour.",
    icon: KeyRoundIcon,
  },
  {
    id: "two-step-sign-in",
    title: "Turn on two-step sign-in",
    topic: "Account",
    text: "Open your security settings and scan the code with an authenticator app. Keep the recovery codes in a safe place.",
    icon: ShieldCheckIcon,
  },
  {
    id: "invite-people",
    title: "Invite people to your team",
    topic: "Team",
    text: "Open the members page and enter one or more email addresses. An invitation works for seven days.",
    icon: UserPlusIcon,
  },
  {
    id: "change-roles",
    title: "Change what people can do",
    topic: "Team",
    text: "Each member has a role. Editors can change files, and viewers can only read and comment.",
    icon: UsersIcon,
  },
  {
    id: "change-card",
    title: "Change your payment card",
    topic: "Billing",
    text: "Add the new card first, and then remove the old one. The next payment uses the new card.",
    icon: CreditCardIcon,
  },
  {
    id: "find-invoices",
    title: "Find your past invoices",
    topic: "Billing",
    text: "The billing page has an invoice for each payment. Choose one to download it as a PDF.",
    icon: ReceiptTextIcon,
  },
  {
    id: "export-data",
    title: "Export your data",
    topic: "Account",
    text: "Ask for an export in your account settings. We send you a link when the file is ready.",
    icon: DownloadIcon,
  },
];

interface ArticleLinkProps extends ComponentPropsWithoutRef<"a"> {
  onOpen: () => void;
}

/**
 * A link that opens an article without a page load. In an app, use the link of
 * the router, which does the same.
 */
const ArticleLink = forwardRef<HTMLAnchorElement, ArticleLinkProps>(
  function ArticleLink({ onOpen, onClick, ...props }, ref) {
    return (
      <a
        {...props}
        ref={ref}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          // The browser opens a new tab.
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          onOpen();
        }}
      />
    );
  },
);

export default function Example() {
  const [value, setValue] = useState("");
  const [articleId, setArticleId] = useState("invite-people");
  const deferredValue = useDeferredValue(value);
  const matches = useMemo(
    () =>
      matchSorter(articles, deferredValue, {
        keys: ["title"],
        baseSort: (a, b) => a.index - b.index,
        // Every result has the text in it, so there is a part to mark.
        threshold: rankings.CONTAINS,
      }),
    [deferredValue],
  );
  const empty = matches.length === 0;
  const article = articles.find((item) => item.id === articleId);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={6}
      className="grid w-[36rem] max-w-full gap-6 shadow-lg"
    >
      <Frame
        $cover
        $layer="brand"
        className="grid justify-items-center gap-4 py-8"
      >
        <ComboboxProvider inputValue={value} setInputValue={setValue}>
          <ComboboxLabel className="text-2xl font-semibold tracking-tight">
            How can we help?
          </ComboboxLabel>
          <InputGroup
            // The popup is as wide as the whole field, with its icon.
            render={<ak.PopoverAnchor />}
            $layer="canvas"
            $rounded="full"
            $p={2.5}
            className="w-full max-w-96"
          >
            <InputSlot aria-hidden $ink={60}>
              <SearchIcon />
            </InputSlot>
            <ComboboxInput autoSelect placeholder="Search the help center" />
          </InputGroup>
          <ComboboxPopover aria-label="Articles">
            <ComboboxList aria-label="Articles">
              {matches.map((article) => (
                <ComboboxItem
                  key={article.id}
                  render={
                    <ArticleLink
                      href={`#${article.id}`}
                      onOpen={() => {
                        setArticleId(article.id);
                        setValue("");
                      }}
                    />
                  }
                  // The title is for the highlight, not for the input.
                  value={article.title}
                  setValueOnClick={false}
                  hideOnClick
                >
                  <ComboboxItemSlot aria-hidden $ink={60} $rowSpan={2}>
                    <article.icon />
                  </ComboboxItemSlot>
                  <ComboboxItemContent>
                    <ComboboxItemLabel>
                      <ak.ComboboxItemValue className="**:data-user-value:underline **:data-user-value:decoration-2 **:data-user-value:underline-offset-4" />
                    </ComboboxItemLabel>
                    <ComboboxItemDescription>
                      {article.topic}
                    </ComboboxItemDescription>
                  </ComboboxItemContent>
                </ComboboxItem>
              ))}
            </ComboboxList>
            {empty && (
              <ComboboxEmpty aria-hidden>
                No articles about “{value}”
              </ComboboxEmpty>
            )}
          </ComboboxPopover>
        </ComboboxProvider>
        <div role="status" className="sr-only">
          {empty && `No articles about “${value}”`}
        </div>
      </Frame>
      {article && (
        <article className="grid gap-2">
          <p className="ak-ink-70 text-sm">{article.topic}</p>
          <h3 className="text-lg font-semibold">{article.title}</h3>
          <p className="min-h-[3lh] text-pretty">{article.text}</p>
        </article>
      )}
    </Frame>
  );
}
