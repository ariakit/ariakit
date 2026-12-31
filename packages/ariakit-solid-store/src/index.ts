import { init, subscribe } from "@ariakit/store";
import type { State, Store, StoreState } from "@ariakit/store";
import {
  createMemo,
  createRenderEffect,
  createSignal,
  onCleanup,
  untrack,
} from "solid-js";
import type { Accessor } from "solid-js";

type Source<T> = T | Accessor<T>;
type Optional<T> = T | null | undefined;
type StoreResult<T, V> = T extends Store ? V : undefined;

function read<T extends Optional<Store>>(source: Source<T>): T {
  return typeof source === "function" ? source() : source;
}

/**
 * Creates and initializes a core store once, until its Solid owner is disposed.
 * Use `createStoreProps` for props that should stay in sync after creation.
 */
export function createStore<P, T extends Store>(
  factory: (props: P) => T,
  props: P,
): T {
  return untrack(() => {
    const store = factory(props);
    onCleanup(init(store));
    return store;
  });
}

/**
 * Binds a store key to a prop and an optional change callback. A value of
 * `undefined` leaves the key uncontrolled. Pass a store accessor to change
 * which store is bound.
 */
export function createStoreProps<
  S extends State,
  K extends keyof S,
  SK extends PropertyKey = never,
>(
  source: Source<Optional<Store<S>>>,
  props: Partial<Pick<S, K>> &
    Partial<Record<NoInfer<SK>, (value: S[K]) => void>>,
  key: K,
  setKey?: SK,
) {
  // Recheck controlled values in the same Solid flush as the owner's response.
  // The callback may decline a change without writing to a signal at all.
  const [changed, invalidate] = createSignal(undefined, {
    equals: false,
    ownedWrite: true,
  });

  createRenderEffect(
    () => {
      changed();
      const value: S[K] | undefined = props[key];

      return {
        store: read(source),
        value,
        setValue: setKey === undefined ? undefined : props[setKey],
      };
    },
    ({ store, value, setValue }) => {
      if (!store) return;
      if (value !== undefined) {
        store.setState(key, () => value);
      } else if (!setValue) return;

      // Subscribe after applying the prop so it never echoes to the setter.
      return subscribe(store, [key], (state) => {
        if (value !== undefined) {
          invalidate(undefined);
        }
        if (!setValue) return;

        // A linked key can follow a prop before its own binding reruns. Only
        // skip that echo. Two requests within one turn can otherwise cancel
        // each other before Solid has committed the first one.
        const current = untrack(() => props[key]);
        if (!Object.is(current, value) && Object.is(current, state[key]))
          return;
        setValue(state[key]);
      });
    },
  );
}

/**
 * Returns a Solid accessor for the whole state, one key, or a selector. Pass an
 * accessor to follow a changing store. A missing store supplies `undefined` to
 * the selector. A list of keys limits store notifications to those keys. Other
 * signals read in a selector are tracked as usual.
 */
export function useStoreState<T extends Optional<Store>>(
  source: Source<T>,
): Accessor<StoreResult<T, StoreState<T>>>;
export function useStoreState<
  T extends Optional<Store>,
  K extends keyof StoreState<T>,
>(source: Source<T>, key: K): Accessor<StoreResult<T, StoreState<T>[K]>>;
export function useStoreState<T extends Optional<Store>, V>(
  source: Source<T>,
  selector: (state: StoreResult<T, StoreState<T>>) => V,
): Accessor<V>;
export function useStoreState<
  T extends Optional<Store>,
  K extends keyof StoreState<T>,
  V,
>(
  source: Source<T>,
  keys: readonly K[],
  selector: (state: StoreResult<T, Pick<StoreState<T>, K>>) => V,
): Accessor<V>;
export function useStoreState(
  source: Source<Optional<Store<Record<PropertyKey, unknown>>>>,
  keyOrSelector?:
    | PropertyKey
    | readonly PropertyKey[]
    | ((state: State | undefined) => unknown),
  selector?: (state: State | undefined) => unknown,
) {
  const key =
    typeof keyOrSelector === "object" || typeof keyOrSelector === "function"
      ? undefined
      : keyOrSelector;
  const keys =
    typeof keyOrSelector === "object"
      ? [...keyOrSelector]
      : key === undefined
        ? null
        : [key];

  // A writable memo takes the new store's snapshot on source changes. Each run
  // owns its subscription, independent of the selector's dependencies. Keep
  // this signal's hydration ID. In Solid 2.0.6, server createSignal does not
  // forward transparent to the memo it creates for a function initializer. See
  // the button-perf hydration test.
  const [snapshot, setSnapshot] = createSignal(
    () => {
      const store = read(source);
      if (!store) return;

      // Server rendering takes a snapshot. No later store write can update
      // markup that has already been emitted.
      if (typeof window !== "undefined" && keys?.length !== 0) {
        onCleanup(
          subscribe(store, keys, () => {
            setSnapshot(store.getState());
          }),
        );
      }

      return store.getState();
    },
    { ownedWrite: true },
  );

  if (keyOrSelector === undefined) {
    return snapshot;
  }

  const select = typeof keyOrSelector === "function" ? keyOrSelector : selector;

  return createMemo(
    () => {
      const state = snapshot();
      if (select) {
        return select(state);
      }
      if (!state) return;
      if (key === undefined) return;
      if (!Object.prototype.hasOwnProperty.call(state, key)) return;

      return state[key];
    },
    { equals: Object.is, transparent: true },
  );
}
