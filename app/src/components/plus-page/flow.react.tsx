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
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getBotCheckToken } from "#app/components/bot-check.react.tsx";
import { authClient } from "#app/lib/auth-client.react.ts";
import { BOT_CHECK_FAILED, getAuthErrorText } from "#app/lib/auth-errors.ts";
import { BOT_CHECK_FIELD } from "#app/lib/bot-check.ts";
import type { License } from "#app/lib/license.ts";
import { licenses } from "#app/lib/license.ts";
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
import type { CornerState } from "./corner-state.ts";
import { setCorner } from "./corner-state.ts";
import { findPart, focusPart, hasFocus, restoreFocus } from "./focus.ts";

/** A step of the checkout. The account has more than one address. */
export type Step = "license" | "account" | "payment";

/** How a path ended: with a payment, or with a seat in a team. */
export type Result = "paid" | "processing" | "joined";

/**
 * What the page is now. A path leads through the steps of one task, such as a
 * purchase. The home is for a person who comes back, and has no steps.
 */
export type Mode = "path" | "home" | "signIn" | "device";

type Offers = Partial<Record<License, Offer>>;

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
   * The path has no choice of a license and no sign-in, and leads back to the
   * account.
   */
  short: boolean;

  offers: Offers;
  /** The checkout knows the price of a buyer better than the page. */
  setOffer: (offer: Offer) => void;
  /** What there is to say about the prices, such as that a code has ended. */
  notice: string | null;
  license: License | null;
  /** The license that the switch shows, before the person chooses it. */
  shownLicense: License;
  setShownLicense: (license: License) => void;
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
  /** Goes to the account, and there to the field for the next person. */
  openInvite: () => void;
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
  /**
   * What the person just paid. After the return from a bank, the prices are the
   * ones of the next purchase already, and nobody knows the amount here.
   */
  paidOffer: Offer | null;
  finish: (checkout: CompletedCheckout) => void;
  /** Loads the page again, such as after a change in another tab. */
  refresh: () => void;
  /**
   * The person went on, and what reads this only fades out. See `Stage`. A late
   * answer must not bring the person back.
   */
  left: boolean;
}

export const FlowContext = createContext<FlowValue | null>(null);

export function useFlow() {
  const flow = useContext(FlowContext);
  if (!flow) throw new Error("useFlow needs a FlowProvider");
  return flow;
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

type HomeProblem = Extract<
  PageProblem,
  "invitation" | "payment" | "unconfirmed"
>;

/** The home shows these above everything else. */
const homeProblems = new Set<PageProblem | null>([
  "invitation",
  "payment",
  "unconfirmed",
] satisfies HomeProblem[]);

export function isHomeProblem(
  problem: PageProblem | null,
): problem is HomeProblem {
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

function isChangingAccount({ place, params }: ServedPage) {
  return !!params.changesAccount && hasSignInForm(place);
}

/**
 * The one with the id of the address or the new one, and else the first one.
 */
function findMembership({ page, account, boughtId }: PageState) {
  const memberships = account?.memberships ?? [];
  const id = boughtId ?? page.params.membershipId;
  return memberships.find((item) => item.id === id) ?? memberships[0] ?? null;
}

/** The address of the account, which shows one of the licenses. */
function getAccountHref({ page, result }: PageState, membershipId?: string) {
  // The payment used the code.
  const code = result && result !== "joined" ? null : page.params.code;
  return getPlaceHref({ view: "account" }, { membershipId, code });
}

/** What the corner of the top bar shows on a page. */
function getCornerState(state: PageState): CornerState {
  const { page, result, short } = state;
  const { place, params } = page;
  const mode = getMode(state);
  const user = isChangingAccount(page) ? null : page.user;
  const getSignInHref = (changesAccount: boolean) => {
    if (place.view === "account") return null;
    const target = { ...place, step: "email" } as const;
    return getPlaceHref(target, { ...params, changesAccount });
  };
  // A buyer can still pay with another account.
  const canChange = !!user && mode === "path" && !short && !result;
  const isChoice = place.view === "checkout" && place.step === "license";
  return {
    email: user?.email ?? null,
    accountHref:
      mode === "home" ? null : getAccountHref(state, findMembership(state)?.id),
    changeHref: canChange ? getSignInHref(true) : null,
    signInHref: !page.user && isChoice ? getSignInHref(false) : null,
  };
}

export interface ServedFrame {
  corner: CornerState;
  /** The license that the page is about. */
  license: License | null;
}

/** What the layout around a page shows before the script of the page runs. */
export function getServedFrame(served: ServedPage): ServedFrame {
  const state = getPageState(served);
  const { place } = served;
  const mode = getMode(state);
  const getLicense = () => {
    if (mode === "device" || mode === "signIn") return null;
    const firstLicense = getFirstLicense(toOffers(served.offers));
    if (place.view !== "checkout") {
      return findMembership(state)?.license ?? firstLicense;
    }
    // A person can also sign in before the choice.
    return place.license ?? (getSignInStep(place) ? null : firstLicense);
  };
  return { corner: getCornerState(state), license: getLicense() };
}

/** Whether one promotion is for both licenses. */
export function isPromotionShared({ personal, team }: Offers) {
  if (!personal?.promotion) return false;
  return personal.promotion.id === team?.promotion?.id;
}

/**
 * The license that the choice shows first. Some countries can have only one.
 */
function getFirstLicense(offers: Offers) {
  return licenses.find((license) => offers[license]) ?? "personal";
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
  const { page, result, problem, short } = state;
  const account = state.account ?? emptyAccount;
  const mode = deleted ? "signIn" : getMode(state);

  // The client router keeps this page and gives it what the next address has.
  const [lastServed, setLastServed] = useState(served);
  if (served !== lastServed) {
    setLastServed(served);
    setState(({ page, account }) => {
      const state = getPageState(served);
      if (page.user?.id !== served.user?.id) return state;
      return { ...state, account: getNewest(account, served.account) };
    });
    setOffers(toOffers(served.offers));
    setDuplicate(served.flash.duplicate ?? null);
    setSignInError(served.signIn.error);
    setBusy(null);
    setPreview(undefined);
    setDeleted(false);
  }

  // The router keeps the place of the scroll for the steps of one task. Another
  // kind of page starts at its top.
  const lastMode = useRef(mode);
  const invites = useRef(false);
  useLayoutEffect(() => {
    if (mode === lastMode.current) return;
    lastMode.current = mode;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (invites.current) {
      invites.current = false;
      const field = findPart("team")?.querySelector<HTMLElement>("input");
      field?.focus({ preventScroll: true });
    }
    if (mode !== "path") return;
    // The link that led here went away with the account. `useStepFocus` is only
    // about the steps after the first one.
    const frame = requestAnimationFrame(() => {
      const step = findPart("step");
      if (step && !hasFocus()) focusPart(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  const { place, params } = page;
  const signInStep = getSignInStep(place);
  const isChanging = isChangingAccount(page);
  // Both are the same person until another one signs in.
  const user = isChanging || deleted ? null : page.user;
  const previousUser = isChanging ? page.user : null;

  const { memberships } = account;
  const membership = findMembership(state);

  const getLicense = () => {
    if (preview) return preview.license;
    if (place.view === "checkout" && place.license) return place.license;
    // The buyer comes back from a bank, or the person joined a team.
    return result ? (membership?.license ?? null) : null;
  };
  const license = getLicense();
  const [switchLicense, setSwitchLicense] = useState<License | null>(null);
  if (license && license !== switchLicense) {
    // A person who goes back to the choice sees the license that they had.
    setSwitchLicense(license);
  }
  const shownLicense = license ?? switchLicense ?? getFirstLicense(offers);
  const getStep = (): Step => {
    // A person can also sign in before the choice of a license.
    if (!license) return signInStep && !preview ? "account" : "license";
    return user ? "payment" : "account";
  };
  const step = getStep();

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
    if (!Object.keys(offers).length) {
      return "Ariakit Plus is not on sale here yet";
    }
    // A promotion for both licenses is a better answer than the code.
    if (isPromotionShared(offers)) return null;
    const shown = Object.values(offers).some(({ promotion }) => promotion);
    if (page.codeProblem === "ended") return `${code} has ended`;
    if (page.codeProblem === "unknown") return `${code} does not work`;
    return saleEnded && !shown ? "The sale has ended" : null;
  };

  const getMembershipHref = (id = membership?.id) => getAccountHref(state, id);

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

  const signOut = async (everywhere: boolean) => {
    const { error } = everywhere
      ? await authClient.revokeSessions()
      : await authClient.signOut();
    if (error) return getAuthErrorText(error, UNKNOWN_ERROR_TEXT);
    await navigate(SIGN_IN_PATH, { history: "replace" });
    return null;
  };

  // The top bar is another island, and the whole page has the color of the
  // license, with the top bar and the menus.
  const latestSignOut = useEffectEvent(signOut);
  useEffect(() => {
    const cornerState = getCornerState(state);
    const signOutHere = () => latestSignOut(false);
    setCorner({
      ...cornerState,
      email: deleted ? null : cornerState.email,
      signOut: signOutHere,
    });
  }, [state, deleted]);
  useEffect(() => () => setCorner(null), []);
  const getPageLicense = () => {
    if (mode === "path") {
      return license || step === "license" ? shownLicense : null;
    }
    return mode === "home" ? (membership?.license ?? shownLicense) : null;
  };
  const pageLicense = getPageLicense();
  useLayoutEffect(() => {
    document.body.dataset.license = pageLicense ?? "none";
  }, [pageLicense]);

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
    shownLicense,
    setShownLicense: setSwitchLicense,
    getLicenseHref,
    openLicense: (next) => {
      if (mode === "path" && !short) {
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
    openInvite: () => {
      invites.current = true;
      void navigate(getMembershipHref());
    },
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
    signOut,
    deleted,
    onDelete: () => {
      const signIn = getPlaceHref({ view: "signIn", step: "email" });
      window.history.replaceState(window.history.state, "", signIn);
      setDeleted(true);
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
    paidOffer:
      result === "paid" && license && place.view === "checkout"
        ? (offers[license] ?? null)
        : null,
    finish: ({ result, membershipId, account }) => {
      showAccount(account);
      updateState(() => ({ result, boughtId: membershipId }));
      // A reload must not start another payment.
      const home = getPlaceHref({ view: "account" }, { membershipId });
      window.history.replaceState(window.history.state, "", home);
    },
    refresh,
    left: false,
  };

  return <FlowContext value={value}>{children}</FlowContext>;
}
