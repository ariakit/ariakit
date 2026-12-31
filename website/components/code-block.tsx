import { hasOwnProperty } from "@ariakit/utils";
import { kebabCase } from "lodash-es";
import Link from "next/link.js";
import type { BundledLanguage, SpecialLanguage, ThemedToken } from "shiki";
import { bundledLanguages, codeToTokensBase, FontStyle } from "shiki";
import { twJoin, twMerge } from "tailwind-merge";
import pageLinks from "@/build-pages/links.ts";
import { isValidHref } from "@/lib/is-valid-href.ts";
import { CopyToClipboard } from "./copy-to-clipboard.tsx";
import { PageHovercardAnchor } from "./page-hovercard.tsx";

interface Props {
  code: string;
  linkReferences?: boolean;
  lang?: string;
  filename?: string;
  lineNumbers?: boolean;
  highlightLines?: number[];
  highlightTokens?: (string | readonly [string, number[]])[];
  type?: "static" | "editor" | "definition";
  definition?: boolean;
  className?: string;
  preClassName?: string;
  onRender?: (hrefs: Iterable<string>) => void;
}

const highlightBeforeStyle = twJoin(
  "relative before:absolute before:left-0 before:top-0 before:h-full before:w-1 before:bg-blue-600",
);

function getExtension(filename?: string) {
  const extension = filename?.split(".").pop();
  if (!extension) return;
  return extension.toLowerCase();
}

function parseFontStyle(fontStyle?: FontStyle) {
  if (!fontStyle) return;
  return twJoin(
    fontStyle & FontStyle.Italic && "italic",
    fontStyle & FontStyle.Bold && "font-bold",
    fontStyle & FontStyle.Underline && "underline",
  );
}

function getLinkableType(token: ThemedToken) {
  if (!token.explanation) return null;

  for (const { scopes } of token.explanation) {
    const s = scopes.map((s) => s.scopeName.replace(/\.[tj]sx?/g, ""));
    if (
      s.includes("variable.other.readwrite.alias") &&
      (s.includes("meta.import") || s.includes("meta.export"))
    ) {
      if (/^[A-Z]/.test(token.content)) return "component-import";
      return "function-import";
    }
    if (
      s.includes("entity.name.function") &&
      s.includes("meta.function-call")
    ) {
      return "function";
    }
    if (
      s.includes("support.class.component") &&
      s.includes("entity.name.tag")
    ) {
      return "component";
    }
    if (
      s.includes("entity.other.attribute-name") &&
      s.includes("meta.tag.attributes")
    ) {
      return "prop";
    }
    if (
      s.includes("meta.object-literal.key") &&
      s.includes("meta.object.member") &&
      s.includes("meta.objectliteral")
    ) {
      return "prop";
    }
    if (
      s.includes("variable.other.readwrite") &&
      s.includes("meta.object.member") &&
      s.includes("meta.objectliteral")
    ) {
      return "prop";
    }
    if (
      s.includes("entity.name.function") &&
      s.includes("meta.definition.method") &&
      s.includes("meta.method.declaration") &&
      s.includes("meta.objectliteral")
    ) {
      return "prop";
    }
  }

  return null;
}

interface TokenContext {
  contextId: string;
  contextTabLevel: number;
}

function getTokenHref(
  token: ThemedToken,
  line: ThemedToken[],
  context: TokenContext,
) {
  if (/^\s{2,}$/.test(token.content)) {
    const tabLevel = token.content.length / 2;
    if (tabLevel <= context.contextTabLevel) {
      context.contextId = "";
      context.contextTabLevel = 0;
    }
    return;
  }
  const type = getLinkableType(token);
  if (!type) return;
  const word = token.content.replace("Ariakit.", "").replace(/:$/, "");
  const id = type === "prop" ? word.toLowerCase() : kebabCase(word);

  const href =
    type === "prop"
      ? `/reference/${context.contextId}#${id}`
      : `/reference/${id}`;

  if (!isValidHref(href, pageLinks)) return;

  if (type === "component" || type === "function") {
    context.contextId = id;
    context.contextTabLevel =
      (line.find((t) => /^\s{2,}$/.test(t.content))?.content.length ?? 0) / 2;
  }

  return href;
}

const lightCache = new Map<string, ThemedToken[][]>();
const darkCache = new Map<string, ThemedToken[][]>();

async function getTokensFromCache(
  code: string,
  lang: BundledLanguage | SpecialLanguage,
  dark = false,
) {
  const cache = dark ? darkCache : lightCache;
  const cached = cache.get(code);
  if (cached) return cached;
  const tokens = await codeToTokensBase(code, {
    lang,
    theme: dark ? "dark-plus" : "light-plus",
    includeExplanation: /[jt]sx?/.test(lang),
  });
  cache.set(code, tokens);
  return tokens;
}

export async function CodeBlock({
  code,
  linkReferences = true,
  filename,
  lang = getExtension(filename),
  type = "static",
  lineNumbers = type === "editor",
  highlightLines,
  highlightTokens,
  className,
  onRender,
}: Props) {
  const previewPaths = new Set<string>();

  code = type === "static" || type === "definition" ? code.trim() : code;

  if (process.env.DISABLE_SHIKI) {
    onRender?.(previewPaths);
    return null;
  }

  const shikiLang =
    lang && hasOwnProperty(bundledLanguages, lang)
      ? (lang as BundledLanguage)
      : "plaintext";

  const lightTokens = await getTokensFromCache(code, shikiLang);
  const darkTokens = await getTokensFromCache(code, shikiLang, true);
  const oneLiner = darkTokens.length === 1;

  const renderLine = (className = "") => {
    const tokensSeen: Record<string, number> = {};
    const context: TokenContext = { contextId: "", contextTabLevel: 0 };
    return (line: ThemedToken[], i: number) => {
      const highlightLine = highlightLines?.includes(i + 1);
      return (
        <div
          key={i}
          className={twJoin(
            type === "static" && "sm:!pl-8 [[data-dialog]_&]:!pl-4",
            type === "static" && lineNumbers && "!pl-0 sm:!pl-0",
            type === "editor" && lineNumbers && "sm:!pl-0",
            type !== "definition" && "px-4 pr-14 sm:pl-[26px]",
            type === "definition" && "px-2",
            highlightLine && "bg-blue-200/20 dark:bg-blue-600/[15%]",
            highlightLine && !lineNumbers && highlightBeforeStyle,
            className,
          )}
        >
          {line.length ? (
            <>
              {line.map((token, j) => {
                const highlightToken = highlightTokens?.some((t) => {
                  const [word, indexes] = Array.isArray(t) ? t : [t];
                  if (token.content !== word) return false;
                  if (!indexes) return token.content === word;
                  if (tokensSeen[word] === undefined) {
                    tokensSeen[word] = 0;
                  }
                  const index = tokensSeen[word]++;
                  return indexes.includes(index);
                });

                const color =
                  !highlightToken && !highlightLine
                    ? token.color
                    : // Adjust contrast for custom component tokens
                      token.color === "#267F99"
                      ? "#227289"
                      : // Adjust contrast for component prop tokens
                        token.color === "#E50000"
                        ? "#CE0000"
                        : token.color;

                const className = twJoin(
                  highlightToken &&
                    "-mx-[3px] rounded bg-black/[7.5%] px-[3px] py-1 dark:bg-white/10",
                  parseFontStyle(token.fontStyle),
                );

                const href =
                  linkReferences &&
                  lang &&
                  /[jt]sx?/.test(lang) &&
                  getTokenHref(token, line, context);

                const getScopes = () => {
                  if (process.env.NODE_ENV === "production") return;
                  return token.explanation
                    ?.flatMap((exp) => exp.scopes.map((s) => s.scopeName))
                    .join(" ");
                };

                if (href) {
                  previewPaths.add(href);
                  return (
                    <PageHovercardAnchor
                      key={j}
                      style={{ color }}
                      className={twJoin(
                        className,
                        "underline decoration-dotted decoration-1 underline-offset-[3px] hover:decoration-solid hover:decoration-2",
                      )}
                      data-scopes={getScopes()}
                      render={<Link href={href} />}
                    >
                      {token.content}
                    </PageHovercardAnchor>
                  );
                }

                return (
                  <span
                    key={j}
                    style={{ color }}
                    className={className}
                    data-scopes={getScopes()}
                  >
                    {token.content}
                  </span>
                );
              })}
              {"\n"}
            </>
          ) : (
            "\n"
          )}
        </div>
      );
    };
  };

  const element = (
    <div
      className={twMerge(
        type !== "definition" && "w-full",
        "relative max-h-[inherit]",
        className,
      )}
    >
      {type === "static" && (
        <CopyToClipboard
          text={code}
          className={twJoin(
            "absolute right-2 top-2 z-[11] h-[37px] rounded-md bg-transparent px-3",
            "text-sm focus-visible:ariakit-outline-input",
            "text-black/75 hover:bg-black/[7.5%] hover:text-black",
            "dark:text-white/75 dark:hover:bg-white/5 dark:hover:text-white",
          )}
        />
      )}
      <pre
        className={twJoin(
          type === "definition"
            ? "w-max max-w-full rounded-md py-1"
            : "w-full pt-4",
          type === "static" && !oneLiner && "sm:pt-8 [[data-dialog]_&]:pt-4",
          type === "static" &&
            "rounded-lg sm:rounded-xl [[data-dialog]_&]:rounded-md",
          type === "editor" && "rounded-b-lg !border-0 sm:rounded-b-xl",
          !oneLiner && (highlightLines?.length || highlightTokens?.length)
            ? "leading-[26px]"
            : "leading-[21px]",
          "relative z-10 flex max-h-[inherit] overflow-auto text-sm text-black dark:text-white",
          "border border-black/[15%] dark:border-gray-650",
          "bg-white dark:bg-gray-850",
        )}
      >
        {lineNumbers && (
          <div
            aria-hidden
            className={twJoin(
              type === "static" && "flex",
              type === "editor" && "hidden sm:flex",
              "sticky left-0 h-full select-none flex-col bg-inherit text-right",
              "text-[#237893] dark:text-[#858585]",
            )}
          >
            {darkTokens.map((_, i) => {
              const highlighted = highlightLines?.includes(i + 1);
              return (
                <span
                  key={i}
                  className={twJoin(
                    type === "static" && "px-4 sm:pl-8 sm:pr-6",
                    type === "editor" && "min-w-[68px] pl-0 pr-[26px]",
                    highlighted &&
                      "bg-blue-200/20 text-[#0b216f] dark:bg-blue-600/[15%] dark:text-[#c6c6c6]",
                    highlighted && highlightBeforeStyle,
                  )}
                >
                  {i + 1}
                </span>
              );
            })}
          </div>
        )}
        <code
          className={twJoin(type !== "definition" && "w-full", "grid h-max")}
        >
          {lightTokens.map(renderLine("block dark:hidden"))}
          {darkTokens.map(renderLine("hidden dark:block"))}
          <div
            className={twJoin(
              type === "static" && !oneLiner && "sm:h-8 [[data-dialog]_&]:h-4",
              type !== "definition" && "h-4",
            )}
          />
        </code>
      </pre>
    </div>
  );

  onRender?.(previewPaths);

  return element;
}
