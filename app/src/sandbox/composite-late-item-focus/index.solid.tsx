import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const store = Ariakit.createCompositeStore();
  const pendingStore = Ariakit.createCompositeStore();
  const initialPendingStore = Ariakit.createCompositeStore();
  const initialPendingTabStore = Ariakit.createTabStore();
  const scrollStore = Ariakit.createCompositeStore({
    defaultActiveId: "late-scroll",
    virtualFocus: false,
  });
  const autoFocusScrollStore = Ariakit.createCompositeStore({
    defaultActiveId: "autofocus-scroll",
    virtualFocus: true,
  });
  const virtualStore = Ariakit.createCompositeStore({
    defaultActiveId: "virtual-late",
    virtualFocus: true,
  });
  const [showLateItem, setShowLateItem] = createSignal(false);
  const [showLateScrollItem, setShowLateScrollItem] = createSignal(false);
  const [showVirtualLateItem, setShowVirtualLateItem] = createSignal(false);
  const [showPendingComposite, setShowPendingComposite] = createSignal(true);
  const [showInitialPendingComposite, setShowInitialPendingComposite] =
    createSignal(false);
  const [showInitialPendingTabList, setShowInitialPendingTabList] =
    createSignal(false);

  return (
    <>
      <Ariakit.Composite aria-label="Actions" store={store}>
        <Ariakit.CompositeItem
          id="first"
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown") return;
            event.preventDefault();
            const activeId = store.getState().activeId;
            store.move(activeId === "late" ? "later" : "late");
          }}
        >
          First
        </Ariakit.CompositeItem>
        {showLateItem() && (
          <>
            <Ariakit.CompositeItem id="late">Late</Ariakit.CompositeItem>
            <Ariakit.CompositeItem id="later">Later</Ariakit.CompositeItem>
          </>
        )}
      </Ariakit.Composite>
      <button type="button" tabindex={0} onClick={() => setShowLateItem(true)}>
        Mount late items
      </button>
      <Ariakit.Composite
        aria-label="Scroll actions"
        role="listbox"
        store={scrollStore}
        style={{ height: "80px", overflow: "auto" }}
        tabindex={0}
      >
        <div style={{ height: "200px" }} />
        {showLateScrollItem() && (
          <Ariakit.CompositeItem data-autofocus id="late-scroll" role="option">
            Late scroll item
          </Ariakit.CompositeItem>
        )}
      </Ariakit.Composite>
      <button
        type="button"
        tabindex={0}
        onClick={() => setShowLateScrollItem(true)}
      >
        Mount late scroll item
      </button>
      <Ariakit.Composite
        aria-label="Autofocus scroll actions"
        role="listbox"
        store={autoFocusScrollStore}
        style={{ height: "80px", overflow: "auto" }}
        tabindex={0}
      >
        <div style={{ height: "200px" }} />
        <Ariakit.CompositeItem autoFocus id="autofocus-scroll" role="option">
          Autofocus scroll item
        </Ariakit.CompositeItem>
      </Ariakit.Composite>
      {/* Focusing a virtual focus composite schedules focus on its active item.
      When that item hasn't registered yet, the schedule outlives the focus that
      created it, so it has to be discarded once the user moves on. */}
      <Ariakit.Composite
        aria-label="Virtual actions"
        role="listbox"
        store={virtualStore}
        tabindex={0}
      >
        {showVirtualLateItem() && (
          <Ariakit.CompositeItem id="virtual-late" role="option">
            Virtual late item
          </Ariakit.CompositeItem>
        )}
      </Ariakit.Composite>
      <button
        type="button"
        tabindex={0}
        onClick={() => setShowVirtualLateItem(true)}
      >
        Mount virtual late item
      </button>
      <section>
        <h2>Pending move target</h2>
        <button
          type="button"
          tabindex={0}
          onClick={() => pendingStore.move("unavailable")}
        >
          Focus unavailable action
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => pendingStore.move(null)}
        >
          Focus pending toolbar
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => pendingStore.move("pending-bold")}
        >
          Focus pending bold action
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => pendingStore.setActiveId(null)}
        >
          Target pending toolbar
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => pendingStore.setActiveId("pending-bold")}
        >
          Target bold action
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => setShowPendingComposite((show) => !show)}
        >
          {showPendingComposite()
            ? "Hide pending toolbar"
            : "Show pending toolbar"}
        </button>
        {showPendingComposite() && (
          <Ariakit.Composite
            aria-label="Pending actions"
            role="toolbar"
            store={pendingStore}
          >
            <Ariakit.CompositeItem id="pending-bold">
              Bold action
            </Ariakit.CompositeItem>
          </Ariakit.Composite>
        )}
        <h3>Initial pending move target</h3>
        <button
          type="button"
          tabindex={0}
          onClick={() => {
            initialPendingStore.move("initial-unavailable");
            initialPendingStore.setActiveId(null);
          }}
        >
          Queue initial unavailable action
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => {
            initialPendingStore.move(null);
            initialPendingStore.setActiveId("initial-bold");
          }}
        >
          Queue initial toolbar
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => setShowInitialPendingComposite(true)}
        >
          Show initially hidden toolbar
        </button>
        {showInitialPendingComposite() && (
          <Ariakit.Composite
            aria-label="Initially hidden actions"
            role="toolbar"
            store={initialPendingStore}
          >
            <Ariakit.CompositeItem id="initial-bold">
              Initial bold action
            </Ariakit.CompositeItem>
          </Ariakit.Composite>
        )}
        <h3>Initial pending derived move target</h3>
        <button
          type="button"
          tabindex={0}
          onClick={() => {
            initialPendingTabStore.move(null);
            initialPendingTabStore.setActiveId("initial-tab");
          }}
        >
          Queue initial tab list
        </button>
        <button
          type="button"
          tabindex={0}
          onClick={() => setShowInitialPendingTabList(true)}
        >
          Show initially hidden tab list
        </button>
        {showInitialPendingTabList() && (
          <Ariakit.TabList
            aria-label="Initially hidden tabs"
            store={initialPendingTabStore}
          >
            <Ariakit.Tab id="initial-tab">Initial tab</Ariakit.Tab>
          </Ariakit.TabList>
        )}
      </section>
    </>
  );
}
