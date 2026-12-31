import { createSignal, createUniqueId } from "solid-js";
import {
  Button,
  Dialog,
  DialogDismiss,
  DialogHeading,
} from "./dialog.solid.tsx";

export default function Example() {
  let buttonRef: HTMLButtonElement | undefined;

  const [open, setOpen] = createSignal(false);

  const [nested, setNested] = createSignal(false);
  const [nestedNested, setNestedNested] = createSignal(false);

  const [nestedParentBackdrop, setNestedParentBackdrop] = createSignal(false);
  const [nestedParentBackdropNested, setNestedParentBackdropNested] =
    createSignal(false);

  const [nestedUnmount, setNestedUnmount] = createSignal(false);
  const [nestedUnmountNested, setNestedUnmountNested] = createSignal(false);

  const [nestedNoPortal, setNestedNoPortal] = createSignal(false);
  const [nestedNoPortalNested, setNestedNoPortalNested] = createSignal(false);

  const [nestedNoPortalPortal, setNestedNoPortalPortal] = createSignal(false);
  const [nestedNoPortalPortalNested, setNestedNoPortalPortalNested] =
    createSignal(false);

  const [nestedNoBackdrop, setNestedNoBackdrop] = createSignal(false);
  const [nestedNoBackdropNested, setNestedNoBackdropNested] =
    createSignal(false);

  const [nestedDismiss, setNestedDismiss] = createSignal(false);
  const [nestedDismissNested, setNestedDismissNested] = createSignal(false);

  const [nestedDismissAnimated, setNestedDismissAnimated] = createSignal(false);
  const [nestedDismissAnimatedNested, setNestedDismissAnimatedNested] =
    createSignal(false);

  const [sibling, setSibling] = createSignal(false);
  const [siblingSibling, setSiblingSibling] = createSignal(false);

  const [siblingParentBackdrop, setSiblingParentBackdrop] = createSignal(false);
  const [siblingParentBackdropSibling, setSiblingParentBackdropSibling] =
    createSignal(false);

  const [siblingUnmount, setSiblingUnmount] = createSignal(false);
  const [siblingUnmountSibling, setSiblingUnmountSibling] = createSignal(false);

  const [siblingNoPortal, setSiblingNoPortal] = createSignal(false);
  const [siblingNoPortalSibling, setSiblingNoPortalSibling] =
    createSignal(false);

  const [siblingNoPortalPortal, setSiblingNoPortalPortal] = createSignal(false);
  const [siblingNoPortalPortalSibling, setSiblingNoPortalPortalSibling] =
    createSignal(false);

  const [siblingNoBackdrop, setSiblingNoBackdrop] = createSignal(false);
  const [siblingNoBackdropSibling, setSiblingNoBackdropSibling] =
    createSignal(false);

  const [siblingDismiss, setSiblingDismiss] = createSignal(false);
  const [siblingDismissSibling, setSiblingDismissSibling] = createSignal(false);

  const [siblingDismissUnmount, setSiblingDismissUnmount] = createSignal(false);
  const [siblingDismissUnmountSibling, setSiblingDismissUnmountSibling] =
    createSignal(false);

  const [siblingDismissAnimated, setSiblingDismissAnimated] =
    createSignal(false);
  const [siblingDismissAnimatedSibling, setSiblingDismissAnimatedSibling] =
    createSignal(false);

  const [siblingDismissAnimatedUnmount, setSiblingDismissAnimatedUnmount] =
    createSignal(false);
  const [
    siblingDismissAnimatedUnmountSibling,
    setSiblingDismissAnimatedUnmountSibling,
  ] = createSignal(false);

  const siblingId = createUniqueId();
  const siblingSiblingId = createUniqueId();
  const siblingParentBackdropId = createUniqueId();
  const siblingParentBackdropSiblingId = createUniqueId();
  const siblingNoPortalId = createUniqueId();
  const siblingNoPortalSiblingId = createUniqueId();
  const siblingNoPortalPortalId = createUniqueId();
  const siblingNoPortalPortalSiblingId = createUniqueId();
  const siblingNoBackdropId = createUniqueId();
  const siblingNoBackdropSiblingId = createUniqueId();

  return (
    <>
      <Button
        ref={(node) => {
          buttonRef = node;
        }}
        onClick={() => setOpen(true)}
      >
        Open dialog
      </Button>

      <Dialog
        unmountOnHide={
          !nestedDismiss() &&
          !nestedDismissNested() &&
          !nestedDismissAnimated() &&
          !nestedDismissAnimatedNested()
        }
        open={open()}
        onClose={() => setOpen(false)}
        getPersistentElements={() => [
          document.getElementById(siblingId)!,
          document.getElementById(siblingSiblingId)!,
          document.getElementById(siblingParentBackdropId)!,
          document.getElementById(siblingParentBackdropSiblingId)!,
          document.getElementById(siblingNoPortalId)!,
          document.getElementById(siblingNoPortalSiblingId)!,
          document.getElementById(siblingNoPortalPortalId)!,
          document.getElementById(siblingNoPortalPortalSiblingId)!,
          document.getElementById(siblingNoBackdropId)!,
          document.getElementById(siblingNoBackdropSiblingId)!,
        ]}
      >
        <DialogHeading>Dialog</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>

        {/* Nested dialog triggers */}
        <Button onClick={() => setNested(true)}>nested</Button>

        <Button onClick={() => setNestedParentBackdrop(true)}>
          nested parent backdrop
        </Button>

        <Button onClick={() => setNestedUnmount(true)}>nested unmount</Button>

        <Button onClick={() => setNestedNoPortal(true)}>
          nested no portal
        </Button>

        <Button onClick={() => setNestedNoPortalPortal(true)}>
          nested no portal portal
        </Button>

        <Button onClick={() => setNestedNoBackdrop(true)}>
          nested no backdrop
        </Button>

        <DialogDismiss
          onClick={() => requestAnimationFrame(() => setNestedDismiss(true))}
        >
          nested dismiss
        </DialogDismiss>

        <DialogDismiss
          onClick={() =>
            requestAnimationFrame(() => setNestedDismissAnimated(true))
          }
        >
          nested dismiss animated
        </DialogDismiss>

        {/* Sibling dialog triggers */}
        <Button onClick={() => setSibling(true)}>sibling</Button>

        <Button onClick={() => setSiblingParentBackdrop(true)}>
          sibling parent backdrop
        </Button>

        <Button onClick={() => setSiblingUnmount(true)}>sibling unmount</Button>

        <Button onClick={() => setSiblingNoPortal(true)}>
          sibling no portal
        </Button>

        <Button onClick={() => setSiblingNoPortalPortal(true)}>
          sibling no portal portal
        </Button>

        <Button onClick={() => setSiblingNoBackdrop(true)}>
          sibling no backdrop
        </Button>

        <DialogDismiss onClick={() => setSiblingDismiss(true)}>
          sibling dismiss
        </DialogDismiss>

        <DialogDismiss onClick={() => setSiblingDismissUnmount(true)}>
          sibling dismiss unmount
        </DialogDismiss>

        <DialogDismiss onClick={() => setSiblingDismissAnimated(true)}>
          sibling dismiss animated
        </DialogDismiss>

        <DialogDismiss onClick={() => setSiblingDismissAnimatedUnmount(true)}>
          sibling dismiss animated unmount
        </DialogDismiss>

        {/* Nested dialog variants */}
        <Dialog open={nested()} onClose={() => setNested(false)}>
          <DialogHeading>nested</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <Button onClick={() => setNestedNested(true)}>nested nested</Button>

          <Dialog open={nestedNested()} onClose={() => setNestedNested(false)}>
            <DialogHeading>nested nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>

        <Dialog
          open={nestedParentBackdrop()}
          onClose={() => setNestedParentBackdrop(false)}
          backdrop={false}
          render={(props) => (
            <div
              class="parent-backdrop fixed inset-0 z-50 bg-black/20"
              hidden={props.hidden}
            >
              <div {...props} />
            </div>
          )}
        >
          <DialogHeading>nested parent backdrop</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <Button onClick={() => setNestedParentBackdropNested(true)}>
            nested parent backdrop nested
          </Button>

          <Dialog
            open={nestedParentBackdropNested()}
            onClose={() => setNestedParentBackdropNested(false)}
            backdrop={false}
            render={(props) => (
              <div
                class="parent-backdrop fixed inset-0 z-50 bg-black/20"
                hidden={props.hidden}
              >
                <div {...props} />
              </div>
            )}
          >
            <DialogHeading>nested parent backdrop nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>

        <Dialog
          open={nestedUnmount()}
          onClose={() => setNestedUnmount(false)}
          unmountOnHide
        >
          <DialogHeading>nested unmount</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <Button onClick={() => setNestedUnmountNested(true)}>
            nested unmount nested
          </Button>

          <Dialog
            open={nestedUnmountNested()}
            onClose={() => setNestedUnmountNested(false)}
            unmountOnHide
          >
            <DialogHeading>nested unmount nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>

        <Dialog
          open={nestedNoPortal()}
          onClose={() => setNestedNoPortal(false)}
          portal={false}
        >
          <DialogHeading>nested no portal</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <Button onClick={() => setNestedNoPortalNested(true)}>
            nested no portal nested
          </Button>

          <Dialog
            open={nestedNoPortalNested()}
            onClose={() => setNestedNoPortalNested(false)}
            portal={false}
          >
            <DialogHeading>nested no portal nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>

        <Dialog
          open={nestedNoBackdrop()}
          onClose={() => setNestedNoBackdrop(false)}
          backdrop={false}
        >
          <DialogHeading>nested no backdrop</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <Button onClick={() => setNestedNoBackdropNested(true)}>
            nested no backdrop nested
          </Button>

          <Dialog
            open={nestedNoBackdropNested()}
            onClose={() => setNestedNoBackdropNested(false)}
            backdrop={false}
          >
            <DialogHeading>nested no backdrop nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>

        <Dialog
          open={nestedNoPortalPortal()}
          onClose={() => setNestedNoPortalPortal(false)}
          portal={false}
        >
          <DialogHeading>nested no portal portal</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <Button onClick={() => setNestedNoPortalPortalNested(true)}>
            nested no portal portal nested
          </Button>

          <Dialog
            open={nestedNoPortalPortalNested()}
            onClose={() => setNestedNoPortalPortalNested(false)}
          >
            <DialogHeading>nested no portal portal nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>

        <Dialog open={nestedDismiss()} onClose={() => setNestedDismiss(false)}>
          <DialogHeading>nested dismiss</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <DialogDismiss
            onClick={() =>
              requestAnimationFrame(() => setNestedDismissNested(true))
            }
          >
            nested dismiss nested
          </DialogDismiss>

          <Dialog
            open={nestedDismissNested()}
            onClose={() => setNestedDismissNested(false)}
          >
            <DialogHeading>nested dismiss nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>

        <Dialog
          animated
          open={nestedDismissAnimated()}
          onClose={() => setNestedDismissAnimated(false)}
        >
          <DialogHeading>nested dismiss animated</DialogHeading>
          <DialogDismiss>Close</DialogDismiss>

          <DialogDismiss
            onClick={() =>
              requestAnimationFrame(() => setNestedDismissAnimatedNested(true))
            }
          >
            nested dismiss animated nested
          </DialogDismiss>

          <Dialog
            animated
            open={nestedDismissAnimatedNested()}
            onClose={() => setNestedDismissAnimatedNested(false)}
          >
            <DialogHeading>nested dismiss animated nested</DialogHeading>
            <DialogDismiss>Close</DialogDismiss>
          </Dialog>
        </Dialog>
      </Dialog>

      {/* Sibling dialog variants */}
      <Dialog
        id={siblingId}
        open={sibling()}
        style={{ "z-index": 100 }}
        onClose={() => setSibling(false)}
        getPersistentElements={() => [
          document.getElementById(siblingSiblingId)!,
        ]}
      >
        <DialogHeading>sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <Button onClick={() => setSiblingSibling(true)}>sibling sibling</Button>
      </Dialog>

      <Dialog
        id={siblingSiblingId}
        open={siblingSibling()}
        style={{ "z-index": 100 }}
        onClose={() => setSiblingSibling(false)}
      >
        <DialogHeading>sibling sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        id={siblingParentBackdropId}
        open={siblingParentBackdrop()}
        onClose={() => setSiblingParentBackdrop(false)}
        getPersistentElements={() => [
          document.getElementById(siblingParentBackdropSiblingId)!,
        ]}
        backdrop={false}
        render={(props) => (
          <div
            class="parent-backdrop fixed inset-0 z-50 bg-black/20"
            style={{ "z-index": 100 }}
            hidden={props.hidden}
          >
            <div {...props} />
          </div>
        )}
      >
        <DialogHeading>sibling parent backdrop</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <Button onClick={() => setSiblingParentBackdropSibling(true)}>
          sibling parent backdrop sibling
        </Button>
      </Dialog>

      <Dialog
        id={siblingParentBackdropSiblingId}
        open={siblingParentBackdropSibling()}
        onClose={() => setSiblingParentBackdropSibling(false)}
        backdrop={false}
        render={(props) => (
          <div
            class="parent-backdrop fixed inset-0 z-50 bg-black/20"
            style={{ "z-index": 100 }}
            hidden={props.hidden}
          >
            <div {...props} />
          </div>
        )}
      >
        <DialogHeading>sibling parent backdrop sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        open={siblingUnmount()}
        onClose={() => setSiblingUnmount(false)}
        unmountOnHide
      >
        <DialogHeading>sibling unmount</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <Button onClick={() => setSiblingUnmountSibling(true)}>
          sibling unmount sibling
        </Button>
      </Dialog>

      <Dialog
        open={siblingUnmountSibling()}
        onClose={() => setSiblingUnmountSibling(false)}
        unmountOnHide
      >
        <DialogHeading>sibling unmount sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        id={siblingNoPortalId}
        open={siblingNoPortal()}
        style={{ "z-index": 100 }}
        onClose={() => setSiblingNoPortal(false)}
        portal={false}
        getPersistentElements={() => [
          document.getElementById(siblingNoPortalSiblingId)!,
        ]}
      >
        <DialogHeading>sibling no portal</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <Button onClick={() => setSiblingNoPortalSibling(true)}>
          sibling no portal sibling
        </Button>
      </Dialog>

      <Dialog
        id={siblingNoPortalSiblingId}
        open={siblingNoPortalSibling()}
        style={{ "z-index": 100 }}
        onClose={() => setSiblingNoPortalSibling(false)}
        portal={false}
      >
        <DialogHeading>sibling no portal sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        id={siblingNoPortalPortalId}
        open={siblingNoPortalPortal()}
        style={{ "z-index": 100 }}
        onClose={() => setSiblingNoPortalPortal(false)}
        portal={false}
        getPersistentElements={() => [
          document.getElementById(siblingNoPortalPortalSiblingId)!,
        ]}
      >
        <DialogHeading>sibling no portal portal</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <Button onClick={() => setSiblingNoPortalPortalSibling(true)}>
          sibling no portal portal sibling
        </Button>
      </Dialog>

      <Dialog
        id={siblingNoPortalPortalSiblingId}
        open={siblingNoPortalPortalSibling()}
        style={{ "z-index": 100 }}
        onClose={() => setSiblingNoPortalPortalSibling(false)}
      >
        <DialogHeading>sibling no portal portal sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        id={siblingNoBackdropId}
        open={siblingNoBackdrop()}
        style={{ "z-index": 100 }}
        onClose={() => setSiblingNoBackdrop(false)}
        backdrop={false}
        getPersistentElements={() => [
          document.getElementById(siblingNoBackdropSiblingId)!,
        ]}
      >
        <DialogHeading>sibling no backdrop</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <Button onClick={() => setSiblingNoBackdropSibling(true)}>
          sibling no backdrop sibling
        </Button>
      </Dialog>

      <Dialog
        id={siblingNoBackdropSiblingId}
        open={siblingNoBackdropSibling()}
        style={{ "z-index": 100 }}
        onClose={() => setSiblingNoBackdropSibling(false)}
        backdrop={false}
      >
        <DialogHeading>sibling no backdrop sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        open={siblingDismiss()}
        onClose={() => setSiblingDismiss(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <DialogDismiss onClick={() => setSiblingDismissSibling(true)}>
          sibling dismiss sibling
        </DialogDismiss>
      </Dialog>

      <Dialog
        open={siblingDismissSibling()}
        onClose={() => setSiblingDismissSibling(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        unmountOnHide
        open={siblingDismissUnmount()}
        onClose={() => setSiblingDismissUnmount(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss unmount</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <DialogDismiss onClick={() => setSiblingDismissUnmountSibling(true)}>
          sibling dismiss unmount sibling
        </DialogDismiss>
      </Dialog>

      <Dialog
        unmountOnHide
        open={siblingDismissUnmountSibling()}
        onClose={() => setSiblingDismissUnmountSibling(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss unmount sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        animated
        open={siblingDismissAnimated()}
        onClose={() => setSiblingDismissAnimated(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss animated</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <DialogDismiss onClick={() => setSiblingDismissAnimatedSibling(true)}>
          sibling dismiss animated sibling
        </DialogDismiss>
      </Dialog>

      <Dialog
        animated
        open={siblingDismissAnimatedSibling()}
        onClose={() => setSiblingDismissAnimatedSibling(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss animated sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>

      <Dialog
        unmountOnHide
        animated
        open={siblingDismissAnimatedUnmount()}
        onClose={() => setSiblingDismissAnimatedUnmount(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss animated unmount</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
        <DialogDismiss
          onClick={() => setSiblingDismissAnimatedUnmountSibling(true)}
        >
          sibling dismiss animated unmount sibling
        </DialogDismiss>
      </Dialog>

      <Dialog
        unmountOnHide
        animated
        open={siblingDismissAnimatedUnmountSibling()}
        onClose={() => setSiblingDismissAnimatedUnmountSibling(false)}
        finalFocus={() => buttonRef ?? null}
      >
        <DialogHeading>sibling dismiss animated unmount sibling</DialogHeading>
        <DialogDismiss>Close</DialogDismiss>
      </Dialog>
    </>
  );
}
