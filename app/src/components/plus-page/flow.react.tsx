/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { navigate } from "astro:transitions/client";
import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { getBotCheckToken } from "#app/components/bot-check.react.tsx";
import { authClient } from "#app/lib/auth-client.react.ts";
import { BOT_CHECK_FAILED, getAuthErrorText } from "#app/lib/auth-errors.ts";
import { BOT_CHECK_FIELD } from "#app/lib/bot-check.ts";
import type { License } from "#app/lib/license.ts";
import type { Membership, PlusAccount } from "#app/lib/membership.ts";
import type { Offer } from "#app/lib/offer.ts";
import { ACCOUNT_PATH, SIGN_IN_PATH } from "#app/lib/paths.ts";
import type { CompletedCheckout } from "#app/lib/plus-client.react.ts";
import {
  readAccount,
  sendTeamAction,
  UNKNOWN_ERROR_TEXT,
} from "#app/lib/plus-client.react.ts";
import type {
  PageProblem,
  ServedPage,
  SignInError,
} from "#app/lib/plus-page.ts";
import { getPromotionEnd, SEND_CODE_ACTION } from "#app/lib/plus-page.ts";
import type { SignInStep } from "#app/lib/plus-place.ts";
import {
  getPlaceHref,
  getSignInStep,
  hasSignInForm,
} from "#app/lib/plus-place.ts";
import type { TeamAction } from "#app/lib/teams.ts";
import { scrollPage, updateSticks } from "./stick.react.tsx";

/** A step of the checkout. The account has more than one address. */
export type Step = "license" | "account" | "payment";

/** How a path ended: with a payment, or with a seat in a team. */
export type Result = "paid" | "processing" | "joined";

/**
 * What the page is now. A path leads through the steps of one task, such as a
 * purchase. The home is for a person who comes back, and has no steps.
 */
export type Mode = "path" | "home" | "signIn" | "device";

export type Offers = Partial<Record<License, Offer>>;

/** The form of the sign-in that waits for an answer. */
export type Busy = "github" | "google" | "form" | null;

export interface FlowValue {
  /** What the server sent for this address. */
  page: ServedPage;
  /** The time of the server, because the clock of a visitor can be wrong. */
  getNow: () => number;
  mode: Mode;
  /** The step that the person does now. */
  step: Step;
  /**
   * The person had a license before this path, or got a seat in place of one.
   * The path has no choice of a license and no sign-in.
   */
  short: boolean;

  offers: Offers;
  /** The checkout knows the price of a buyer better than the page. */
  setOffer: (offer: Offer) => void;
  /** Why the page shows no promotion. */
  notice: string | null;
  license: License | null;
  /** The license that the person did not pay for yet. */
  buying: License | null;
  /**
   * The address of a license, or of the choice. A person who signs in with
   * another account goes on with that.
   */
  getLicenseHref: (license: License | null, changesAccount?: boolean) => string;
  /** Goes to a license, or to the choice, and does not wait for the server. */
  openLicense: (license: License | null) => void;

  /** The person who is signed in, unless they change their account. */
  user: ServedPage["user"];
  /** The account that the buyer left to use another one. */
  previousUser: ServedPage["user"];
  account: PlusAccount;
  memberships: Membership[];
  /** The one that the page shows. */
  membership: Membership | null;
  getMembershipHref: (id?: string) => string;
  openHome: () => void;
  /** Runs an action of a team, and returns the text of an error. */
  runAction: (action: TeamAction) => Promise<string | null>;
  /** Accepts an invitation, and returns the text of an error. */
  joinTeam: (invitationId: string) => Promise<string | null>;
  /** Reads the account again. */
  reload: () => Promise<PlusAccount | null>;
  /** The server saved a password of the person. */
  onPasswordSave: () => void;
  signOut: (everywhere: boolean) => Promise<string | null>;
  deleted: boolean;
  onDelete: () => void;

  duplicate: License | null;
  dismissDuplicate: () => void;
  problem: PageProblem | null;

  /** The step of the sign-in that the form of the page shows. */
  signInStep: SignInStep;
  signInError: SignInError | null;
  clearSignInError: () => void;
  getSignInHref: (step: SignInStep, changesAccount?: boolean) => string;
  busy: Busy;
  setBusy: (busy: Busy) => void;
  /** Sends a form of the sign-in to the page. */
  submitSignIn: (form: HTMLFormElement, data: FormData) => void;

  result: Result | null;
  finish: (checkout: CompletedCheckout) => void;
  /** Loads the page again, such as after a change in another tab. */
  refresh: () => void;

  /**
   * The box that the person went to on a path. Without one, the open step of
   * the path is the current one.
   */
  active: string | null;
  setActive: (step: string | null) => void;
}

const FlowContext = createContext<FlowValue | null>(null);

export function useFlow() {
  const flow = useContext(FlowContext);
  if (!flow) throw new Error("useFlow needs a FlowProvider");
  return flow;
}

/**
 * The step of the page or box that has a name in `data-step` or `data-seat`.
 */
function findStep(name: "seat" | "step", step: string) {
  return document.querySelector<HTMLElement>(`[data-${name}="${step}"]`);
}

/** Where the page has to be, so that a step starts right below the header. */
function getStepTop(step: string) {
  if (step === "license") return 0;
  const seat = findStep("seat", step);
  if (!seat) return null;
  const margin = Number.parseFloat(getComputedStyle(seat).scrollMarginTop);
  return seat.getBoundingClientRect().top + window.scrollY - margin;
}

/** Scrolls to a box of the page, also while the boxes change their size. */
export function goToBox(step: string, onEnd?: () => void) {
  scrollPage(() => getStepTop(step), onEnd);
}

/** Focuses a part of the page that is no control. */
function focusPart(element: HTMLElement) {
  element.tabIndex = -1;
  element.style.outline = "none";
  element.focus({ preventScroll: true });
}

/**
 * Gives the focus to a box after an action of the person that took its own
 * control away. Without a step, or when that box is gone too, the first box of
 * the page gets it.
 */
export function restoreFocus(step?: string) {
  // The page renders first, and a dialog that closes can give the focus back
  // itself.
  setTimeout(() => {
    if (document.activeElement !== document.body) return;
    const box = step && findStep("step", step)?.querySelector("section");
    const part = box || document.querySelector<HTMLElement>("main section");
    if (!part) return;
    focusPart(part);
  }, 200);
}

function focusStep(step: string) {
  // A phone would open its keyboard over the step.
  if (!matchMedia("(pointer: fine)").matches) return;
  const element = findStep("step", step);
  if (!element) return;
  // The step can focus its own field.
  if (element.contains(document.activeElement)) return;
  // Stripe's fields are in a frame, and the page cannot look into it. The box
  // takes the focus, so the next Tab goes to the first field.
  if (step === "payment") {
    focusPart(element.querySelector<HTMLElement>("section") ?? element);
    return;
  }
  const field = element.querySelector<HTMLElement>("input, a[href]");
  field?.focus({ preventScroll: true });
}

/**
 * Changes the page, and moves the license and the account to their new place in
 * the browsers that can.
 */
function morph(update: () => void) {
  const change = () => {
    flushSync(update);
    window.scrollTo({ top: 0, behavior: "instant" });
    updateSticks();
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !document.startViewTransition) {
    // React cannot render right away inside of its own effect.
    queueMicrotask(change);
    return;
  }
  document.startViewTransition(change);
}

/** What depends on the person of a page. */
interface PageState {
  page: ServedPage;
  account: PlusAccount | null;
  result: Result | null;
  /** The license or the seat that is new. */
  boughtId: string | null;
  problem: PageProblem | null;
  short: boolean;
}

function getPageState(page: ServedPage): PageState {
  const { account, flash } = page;
  return {
    page,
    account,
    result: flash.result ?? null,
    boughtId: flash.membershipId ?? null,
    problem: flash.problem ?? null,
    short: isShortPath(page),
  };
}

/** The answers can come in another order than the server read them. */
function getNewest(current: PlusAccount | null, next: PlusAccount | null) {
  if (!current) return next;
  if (!next) return next;
  if (current.readAt > next.readAt) return current;
  // An account never loses its password, so the server read this before the
  // person saved one.
  const password = current.methods.password || next.methods.password;
  return { ...next, methods: { ...next.methods, password } };
}

/** The home shows these above everything else. */
const homeProblems = new Set<PageProblem | null>([
  "invitation",
  "payment",
  "unconfirmed",
]);

export function isHomeProblem(problem: PageProblem | null) {
  return homeProblems.has(problem);
}

function getMode({ page, result }: PageState): Mode {
  const { view } = page.place;
  if (view === "device") return "device";
  if (view === "signIn") return "signIn";
  // A payment or a new seat is news only once. The next visit has no result.
  return view === "checkout" || result ? "path" : "home";
}

/** Whether the person had something before the path of a page. */
function isShortPath({ account, flash, place, params }: ServedPage) {
  // Only the long path has the sign-in.
  if (params.changesAccount && hasSignInForm(place)) return false;
  const memberships = account?.memberships ?? [];
  return memberships.some(({ id }) => id !== flash.membershipId);
}

function toOffers(offers: Offer[]): Offers {
  return Object.fromEntries(offers.map((offer) => [offer.license, offer]));
}

const emptyAccount: PlusAccount = {
  memberships: [],
  invitations: [],
  logins: [],
  methods: { providers: [], password: false },
  billing: false,
  readAt: 0,
};

// The browser waits for an answer as long as the server sends nothing.
const ANSWER_TIMEOUT = 30 * 1000;

/** `setTimeout` runs at once for a time that is longer. */
const MAX_TIMEOUT = 2 ** 31 - 1;

export interface FlowProviderProps {
  served: ServedPage;
  children: ReactNode;
}

export function FlowProvider({ served, children }: FlowProviderProps) {
  const [state, setState] = useState(() => getPageState(served));
  const [offers, setOffers] = useState(() => toOffers(served.offers));
  const [duplicate, setDuplicate] = useState(served.flash.duplicate ?? null);
  const [signInError, setSignInError] = useState(served.signIn.error);
  const [busy, setBusy] = useState<Busy>(null);
  // The choice of a license before the server answers.
  const [preview, setPreview] = useState<{ license: License | null }>();
  const [saleEnded, setSaleEnded] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const { page, result, boughtId, problem, short } = state;
  const account = state.account ?? emptyAccount;
  const mode = deleted ? "signIn" : getMode(state);

  const applyPage = (next: ServedPage) => {
    setState(({ page, account }) => {
      const state = getPageState(next);
      if (page.user?.id !== next.user?.id) return state;
      return { ...state, account: getNewest(account, next.account) };
    });
    setOffers(toOffers(next.offers));
    setDuplicate(next.flash.duplicate ?? null);
    setSignInError(next.signIn.error);
    setBusy(null);
    setPreview(undefined);
    setDeleted(false);
  };

  // The client router keeps this page and gives it what the next address has.
  const [lastServed, setLastServed] = useState(served);
  const [nextPage, setNextPage] = useState<ServedPage | null>(null);
  if (served !== lastServed) {
    setLastServed(served);
    if (getMode(getPageState(served)) === mode) {
      applyPage(served);
    } else {
      setNextPage(served);
    }
  }
  // Another kind of page has other boxes, so the ones of both move over.
  const showNextPage = useRef<() => void>(null);
  useEffect(() => {
    showNextPage.current = () => {
      if (!nextPage) return;
      applyPage(nextPage);
      setNextPage(null);
    };
  });
  useEffect(() => {
    if (!nextPage) return;
    morph(() => showNextPage.current?.());
  }, [nextPage]);

  const { place, params } = page;
  const signInStep = getSignInStep(place);
  const isChanging = !!params.changesAccount && hasSignInForm(place);
  // Both are the same person until another one signs in.
  const user = isChanging || deleted ? null : page.user;
  const previousUser = isChanging ? page.user : null;

  const { memberships } = account;
  const membershipId = boughtId ?? params.membershipId;
  const membership =
    memberships.find(({ id }) => id === membershipId) ?? memberships[0] ?? null;

  const getLicense = () => {
    if (preview) return preview.license;
    if (place.view === "checkout" && place.license) return place.license;
    // The buyer comes back from a bank.
    return result && result !== "joined" ? (membership?.license ?? null) : null;
  };
  const license = getLicense();
  const getStep = (): Step => {
    // A person can also sign in before the choice of a license.
    if (!license) return signInStep && !preview ? "account" : "license";
    return user ? "payment" : "account";
  };
  const step = getStep();

  // The next step is the current one, wherever the person was before. A license
  // is progress too, for a person who opened the sign-in before the choice. The
  // choice of a license stays the current one when "Continue as" ends the
  // change of the account.
  const stepKey = `${license}:${step}:${!!user}`;
  const [lastStepKey, setLastStepKey] = useState(stepKey);
  if (stepKey !== lastStepKey) {
    setLastStepKey(stepKey);
    setActive(null);
  }

  // The page follows the person to the next step, and focuses it.
  const scrolledStepKey = useRef(stepKey);
  const isLongPath = mode === "path" && !short;
  useEffect(() => {
    if (stepKey === scrolledStepKey.current) return;
    scrolledStepKey.current = stepKey;
    if (!isLongPath) return;
    goToBox(step, () => focusStep(step));
  }, [stepKey, step, isLongPath]);

  // A person who arrives with finished steps starts at the open one, without a
  // scroll.
  const firstStep = useRef(isLongPath ? step : null);
  useLayoutEffect(() => {
    if (!firstStep.current) return;
    const { current: name } = firstStep;
    const jump = () => {
      window.scrollTo({ top: getStepTop(name) ?? 0, behavior: "instant" });
    };
    jump();
    const frame = requestAnimationFrame(() => {
      jump();
      const late = document.querySelector<HTMLElement>("[data-late]");
      if (!late) return;
      late.dataset.placed = "";
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // The page can come back from the cache of the browser after a person left
  // for the sign-in of another site.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setBusy(null);
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const hasUser = !!user;
  const refresh = useCallback(() => {
    const url = new URL(window.location.href);
    // The session can be over. The address of the account then shows the page
    // about Ariakit Plus, and the sign-in leads back to the account.
    if (hasUser && url.pathname === ACCOUNT_PATH) {
      url.pathname = SIGN_IN_PATH;
    }
    void navigate(url.href, { history: "replace" });
  }, [hasUser]);

  const clockOffset = useRef(0);
  useEffect(() => {
    clockOffset.current = served.now - Date.now();
  }, [served]);
  const getNow = useCallback(() => Date.now() + clockOffset.current, []);

  // A person who pays keeps the price that the payment started with.
  const paying = step === "payment";
  const promotionEnd = getPromotionEnd(Object.values(offers));
  useEffect(() => {
    if (!promotionEnd || paying) return;
    const delay = promotionEnd - getNow();
    if (delay > MAX_TIMEOUT) return;
    const timer = setTimeout(
      () => {
        setSaleEnded(true);
        refresh();
      },
      Math.max(0, delay) + 500,
    );
    return () => clearTimeout(timer);
  }, [promotionEnd, paying, refresh, getNow]);

  const userId = page.user?.id;
  /**
   * Changes the page after an answer about this person. Another one can have
   * signed in since the request, or nobody is signed in anymore.
   */
  const updateState = useCallback(
    (update: (current: PageState) => Partial<PageState>) => {
      setState((current) => {
        if (current.page.user?.id !== userId) return current;
        return { ...current, ...update(current) };
      });
    },
    [userId],
  );
  const showAccount = useCallback(
    (next: PlusAccount) =>
      updateState(({ account }) => ({ account: getNewest(account, next) })),
    [updateState],
  );

  const reload = useCallback(async () => {
    if (!userId) return null;
    const next = await readAccount(userId);
    if (next === "signedOut") {
      refresh();
      return null;
    }
    if (next) {
      showAccount(next);
    }
    return next;
  }, [userId, refresh, showAccount]);

  // Other people change a team, and a bank confirms a payment, while the page
  // is in the background.
  const isHome = mode === "home";
  const { readAt } = account;
  useEffect(() => {
    if (!isHome) return;
    const onChange = () => {
      if (document.visibilityState !== "visible") return;
      if (getNow() - readAt < 20_000) return;
      void reload();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [isHome, readAt, reload, getNow]);

  const runAction = async (action: TeamAction) => {
    const error = await sendTeamAction(action);
    // Also after an error, because another person can have changed the team.
    await reload();
    restoreFocus("teamId" in action ? "team" : undefined);
    return error;
  };

  const setOffer = useCallback((offer: Offer) => {
    setOffers((current) => ({ ...current, [offer.license]: offer }));
  }, []);

  const getNotice = () => {
    const { code } = params;
    const shown = Object.values(offers).some(({ promotion }) => promotion);
    if (page.codeProblem === "ended") return `${code} has ended`;
    if (page.codeProblem === "unknown") return `${code} does not work`;
    return saleEnded && !shown ? "The sale has ended" : null;
  };

  const getMembershipHref = (id = membership?.id) => {
    // The payment used the code.
    const code = result && result !== "joined" ? null : params.code;
    return getPlaceHref({ view: "account" }, { membershipId: id, code });
  };

  const getLicenseHref = (
    next: License | null,
    changesAccount = !!previousUser,
  ) => {
    const { code } = params;
    if (next) {
      const paysNow = !!page.user && !changesAccount;
      // A person whose code is on its way does not ask for it again.
      const openStep = paysNow ? "payment" : (signInStep ?? "email");
      return getPlaceHref(
        { view: "checkout", license: next, step: openStep },
        { code, changesAccount },
      );
    }
    if (memberships.length && !changesAccount) return getMembershipHref();
    return getPlaceHref(
      { view: "checkout", license: null, step: "license" },
      { code, changesAccount },
    );
  };

  const getSignInHref = (
    next: SignInStep,
    changesAccount = params.changesAccount,
  ) => {
    const target =
      place.view === "account"
        ? ({ view: "signIn", step: next } as const)
        : { ...place, step: next };
    return getPlaceHref(target, { ...params, changesAccount });
  };
  const formStep = signInStep ?? "email";

  const value: FlowValue = {
    page,
    getNow,
    mode,
    step,
    short,
    offers,
    setOffer,
    notice: getNotice(),
    license,
    buying: result ? null : license,
    getLicenseHref,
    openLicense: (next) => {
      if (isLongPath) {
        setPreview({ license: next });
      }
      void navigate(getLicenseHref(next));
    },
    user,
    previousUser,
    account,
    memberships,
    membership,
    getMembershipHref,
    openHome: () => void navigate(getMembershipHref()),
    runAction,
    joinTeam: async (invitationId) => {
      const invitation = account.invitations.find(
        ({ id }) => id === invitationId,
      );
      // The first license of a person is the end of a path.
      const ends = !memberships.length;
      const known = new Set(memberships.map(({ id }) => id));
      const { href } = window.location;
      const error = await sendTeamAction({ action: "accept", invitationId });
      if (error || !invitation || !userId) {
        const next = await reload();
        // The box that would show the error is gone with the invitation. After
        // an answer in another tab, the team is there.
        const isGone = !next?.invitations.some(({ id }) => id === invitationId);
        const hasNewTeam = next?.memberships.some(({ id }) => !known.has(id));
        if (next && isGone && !hasNewTeam) {
          updateState(() => ({ problem: "invitation" }));
        }
        restoreFocus();
        return error;
      }
      const next = await readAccount(userId);
      if (!next || next === "signedOut") {
        refresh();
        return null;
      }
      showAccount(next);
      // The person went on, such as to a payment, and stays there.
      if (window.location.href !== href) return null;
      const joined = next.memberships.find(({ id }) => !known.has(id));
      updateState(({ short }) => ({
        boughtId: joined?.id ?? null,
        problem: null,
        result: ends ? "joined" : null,
        short: ends || short,
      }));
      // The result takes the focus itself.
      if (!ends) {
        restoreFocus();
      }
      return null;
    },
    reload,
    onPasswordSave: () => {
      // The answer about the account can get lost, and the password is there.
      updateState(({ account }) => {
        if (!account) return {};
        const methods = { ...account.methods, password: true };
        return { account: { ...account, methods } };
      });
      void reload();
    },
    signOut: async (everywhere) => {
      const { error } = everywhere
        ? await authClient.revokeSessions()
        : await authClient.signOut();
      if (error) return getAuthErrorText(error, UNKNOWN_ERROR_TEXT);
      await navigate(SIGN_IN_PATH, { history: "replace" });
      return null;
    },
    deleted,
    onDelete: () => {
      const signIn = getPlaceHref({ view: "signIn", step: "email" });
      window.history.replaceState(window.history.state, "", signIn);
      morph(() => setDeleted(true));
    },
    duplicate,
    dismissDuplicate: () => {
      setDuplicate(null);
      restoreFocus();
    },
    problem,
    signInStep: formStep,
    signInError,
    clearSignInError: () => setSignInError(null),
    getSignInHref,
    busy,
    setBusy,
    submitSignIn: async (form, data) => {
      if (busy) return;
      setBusy("form");
      setSignInError(null);
      const fail = (error: { status: number; code?: string }) => {
        setBusy(null);
        setSignInError({ field: "form", text: getAuthErrorText(error) });
      };
      // The sign-in with a code is the only one that needs no check.
      const sendsCode = data.get("action") === SEND_CODE_ACTION;
      if (formStep !== "code" || sendsCode) {
        try {
          data.set(BOT_CHECK_FIELD, await getBotCheckToken());
        } catch {
          fail({ status: 403, code: BOT_CHECK_FAILED });
          return;
        }
      }
      const timer = setTimeout(() => fail({ status: 503 }), ANSWER_TIMEOUT);
      await navigate(getSignInHref(formStep), {
        formData: data,
        sourceElement: form,
        // Back goes to the step before the code or the password, which is over
        // after them.
        history: formStep === "email" ? "auto" : "replace",
      });
      clearTimeout(timer);
    },
    result,
    finish: ({ result, membershipId, account }) => {
      showAccount(account);
      updateState(() => ({ result, boughtId: membershipId }));
      // A reload must not start another payment.
      const home = getPlaceHref({ view: "account" }, { membershipId });
      window.history.replaceState(window.history.state, "", home);
    },
    refresh,
    active,
    setActive,
  };

  return <FlowContext.Provider value={value}>{children}</FlowContext.Provider>;
}
