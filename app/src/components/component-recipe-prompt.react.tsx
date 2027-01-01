/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useRef, useState } from "react";
import {
  CopyPromptButton,
  copyPromptMessages,
  useCopyPrompt,
} from "#app/components/copy-prompt-button.react.tsx";
import { getRecipePrompt } from "#app/lib/example-prompt.ts";

// The popover brings TanStack Query and the code block, which the page needs
// only when someone wants the prompt, so its module loads then.
function loadPopover() {
  return import("#app/components/component-recipe-popover.react.tsx");
}

type PopoverModule = Awaited<ReturnType<typeof loadPopover>>;

export interface ComponentRecipePromptProps {
  /** The title of the component page, such as `Checkbox`. */
  title: string;
  /**
   * The name of the recipe in the CLI, which is also the name of its first
   * example, such as `checkbox`.
   */
  recipeName: string;
  /** The highlighted command that adds the first example. */
  commandHtml: string;
}

/**
 * The button that copies a prompt for all examples of a recipe. A popover shows
 * the result, and the command as another way to get the code. As in the cards
 * of a recipe page, the popover shows once its module loads, which starts on a
 * sign of intent.
 */
export function ComponentRecipePrompt({
  title,
  recipeName,
  commandHtml,
}: ComponentRecipePromptProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [module, setModule] = useState<PopoverModule>();
  const [wanted, setWanted] = useState(false);
  const open = wanted && !!module;
  const getPrompt = () =>
    getRecipePrompt({ title, name: recipeName, site: window.location.origin });
  const prompt = useCopyPrompt(getPrompt, wanted);

  const prepare = async () => {
    try {
      const module = await loadPopover();
      // The popover shows other parts to a person without Ariakit Plus, and for
      // a recipe that the last release doesn't have.
      await module.preparePrompt(recipeName);
      setModule(module);
      return module;
    } catch {
      // A failed request, such as offline. The next press tries again.
      setWanted(false);
      return null;
    }
  };

  const canCopy = async () => {
    const module = await prepare();
    // Without the popover, nothing tells whether the last release has the
    // recipe, so the button still copies.
    return !module || module.hasPrompt(recipeName);
  };

  const close = () => {
    prompt.reset();
    setWanted(false);
  };

  const press = () => {
    if (wanted) {
      close();
      return;
    }
    setWanted(true);
    if (!module) {
      void prompt.copy({ travels: true, allowed: canCopy() });
      return;
    }
    if (module.hasPrompt(recipeName)) {
      void prompt.copy({ travels: true });
    }
    // The access can be old.
    void prepare();
  };

  return (
    <>
      <CopyPromptButton
        ref={buttonRef}
        // The popover shows the result, unless it can't load.
        feedback={wanted ? undefined : prompt.feedback}
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={prepare}
        onFocus={prepare}
        onClick={press}
        $layer="brand"
        $lightnessPush={false}
        $rounded="lg"
        $forceRounded
      />
      {/* The element is always there, because screen readers can miss the text
          of a new one. */}
      <span role="status" className="sr-only">
        {!prompt.travels &&
          prompt.feedback &&
          copyPromptMessages[prompt.feedback]}
      </span>
      {module && (
        <module.ComponentRecipePopover
          open={open}
          onClose={close}
          buttonRef={buttonRef}
          recipeName={recipeName}
          commandHtml={commandHtml}
          onCopyPrompt={() => prompt.copy({ travels: false })}
          promptFeedback={prompt.feedback}
          promptSourceRef={prompt.travels ? buttonRef : null}
          onPromptArrive={prompt.arrive}
        />
      )}
    </>
  );
}
