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
import { getPlaceHref, getSignInStep } from "#app/lib/plus-place.ts";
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
  /** The address of a license, or of the choice. */
  getLicenseHref: (license: License | null) => string;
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
  signOut: (everywhere: boolean) => Promise<string | null>;
  deleted: boolean;
  onDelete: () => void;

  duplicate: License | null;
  dismissDuplicate: () => void;
  problem: PageProblem | null;

  /** The step of the sign-in, when the page has one. */
  signInStep: SignInStep | null;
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
  const field =
    element.querySelector<HTMLElement>("input, a[href]") ??
    element.querySelector<HTMLElement>("button");
  if (field) {
    field.focus({ preventScroll: true });
    return;
  }
  // Stripe's fields are in a frame, so the step itself takes the focus. The
  // form that had it is gone.
  focusPart(element);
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

interface PageState {
  page: ServedPage;
  account: PlusAccount | null;
  result: Result | null;
}

function getPageState(page: ServedPage): PageState {
  return { page, account: page.account, result: page.flash.result ?? null };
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
function isShortPath({ account, flash }: ServedPage) {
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
  const [short, setShort] = useState(() => isShortPath(served));
  const [boughtId, setBoughtId] = useState(served.flash.membershipId ?? null);
  const [duplicate, setDuplicate] = useState(served.flash.duplicate ?? null);
  const [signInError, setSignInError] = useState(served.signIn.error);
  const [busy, setBusy] = useState<Busy>(null);
  // The choice of a license before the server answers.
  const [preview, setPreview] = useState<{ license: License | null }>();
  const [saleEnded, setSaleEnded] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [problem, setProblem] = useState(served.flash.problem ?? null);
  const [active, setActive] = useState<string | null>(null);
  const { page, result } = state;
  const account = state.account ?? emptyAccount;
  const mode = deleted ? "signIn" : getMode(state);

  const applyPage = (next: ServedPage) => {
    setState(getPageState(next));
    setOffers(toOffers(next.offers));
    setShort(isShortPath(next));
    setBoughtId(next.flash.membershipId ?? null);
    setDuplicate(next.flash.duplicate ?? null);
    setProblem(next.flash.problem ?? null);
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
  // Both are the same person until another one signs in.
  const user = signInStep || deleted ? null : page.user;
  const previousUser = signInStep ? page.user : null;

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
  const step: Step = !license ? "license" : user ? "payment" : "account";

  // The next step is the current one, wherever the person was before.
  const [lastStep, setLastStep] = useState(step);
  if (step !== lastStep) {
    setLastStep(step);
    setActive(null);
  }

  // The page follows the person to the next step, and focuses it.
  const scrolledStep = useRef(step);
  const isLongPath = mode === "path" && !short;
  useEffect(() => {
    if (step === scrolledStep.current) return;
    scrolledStep.current = step;
    if (!isLongPath) return;
    goToBox(step, () => focusStep(step));
  }, [step, isLongPath]);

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

  const refresh = useCallback(() => {
    void navigate(window.location.href, { history: "replace" });
  }, []);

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
  const lastRead = useRef<AbortController>(null);
  const lastReadTime = useRef(served.now);
  const reload = useCallback(async () => {
    if (!userId) return null;
    // An older answer can be from before the last change.
    lastRead.current?.abort();
    const controller = new AbortController();
    lastRead.current = controller;
    const next = await readAccount(userId, controller.signal);
    if (controller.signal.aborted) return null;
    lastReadTime.current = getNow();
    if (next === "signedOut") {
      refresh();
      return null;
    }
    if (next) {
      setState((current) => ({ ...current, account: next }));
    }
    return next;
  }, [userId, refresh, getNow]);

  // Other people change a team, and a bank confirms a payment, while the page
  // is in the background.
  const isHome = mode === "home";
  useEffect(() => {
    if (!isHome) return;
    const onChange = () => {
      if (document.visibilityState !== "visible") return;
      if (getNow() - lastReadTime.current < 20_000) return;
      void reload();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [isHome, reload, getNow]);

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

  const getLicenseHref = (next: License | null) => {
    const { code } = params;
    if (next) {
      const openStep = page.user ? "payment" : "email";
      return getPlaceHref(
        { view: "checkout", license: next, step: openStep },
        { code },
      );
    }
    if (memberships.length) return getMembershipHref();
    return getPlaceHref(
      { view: "checkout", license: null, step: "license" },
      { code },
    );
  };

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
      const error = await sendTeamAction({ action: "accept", invitationId });
      if (error || !invitation || !userId) {
        const next = await reload();
        // The box that would show the error is gone with the invitation. After
        // an answer in another tab, the team is there.
        const isGone = !next?.invitations.some(({ id }) => id === invitationId);
        const hasNewTeam = next?.memberships.some(({ id }) => !known.has(id));
        if (next && isGone && !hasNewTeam) {
          setProblem("invitation");
        }
        restoreFocus();
        return error;
      }
      const next = await readAccount(userId);
      if (!next || next === "signedOut") {
        refresh();
        return null;
      }
      const joined = next.memberships.find(({ id }) => !known.has(id));
      setBoughtId(joined?.id ?? null);
      setProblem(null);
      if (ends) {
        // The result takes the focus itself.
        setShort(true);
      } else {
        restoreFocus();
      }
      setState((current) => ({
        ...current,
        account: next,
        result: ends ? "joined" : null,
      }));
      return null;
    },
    reload,
    signOut: async (everywhere) => {
      const { error } = everywhere
        ? await authClient.revokeSessions()
        : await authClient.signOut();
      if (error) return getAuthErrorText(error, UNKNOWN_ERROR_TEXT);
      const home = getPlaceHref({ view: "account" });
      await navigate(home, { history: "replace" });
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
    signInStep,
    signInError,
    clearSignInError: () => setSignInError(null),
    getSignInHref: (next, changesAccount = params.changesAccount) => {
      const target =
        place.view === "account"
          ? ({ view: "signIn", step: next } as const)
          : { ...place, step: next };
      return getPlaceHref(target, { ...params, changesAccount });
    },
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
      if (signInStep !== "code" || sendsCode) {
        try {
          data.set(BOT_CHECK_FIELD, await getBotCheckToken());
        } catch {
          fail({ status: 403, code: BOT_CHECK_FAILED });
          return;
        }
      }
      const timer = setTimeout(() => fail({ status: 503 }), ANSWER_TIMEOUT);
      await navigate(getPlaceHref(place, params), {
        formData: data,
        sourceElement: form,
        // Back goes to the step before the code or the password, which is over
        // after them.
        history: signInStep === "email" ? "auto" : "replace",
      });
      clearTimeout(timer);
    },
    result,
    finish: ({ result, membershipId, account }) => {
      setBoughtId(membershipId);
      setState((current) => ({ ...current, account, result }));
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
