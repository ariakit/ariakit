import * as Ariakit from "@ariakit/solid";

function AttachmentPreview() {
  return (
    <aside aria-label="Attachment preview">
      <Ariakit.Button>Preview settings</Ariakit.Button>
      <iframe
        title="Contract document preview"
        srcdoc="<button>Download document</button>"
      />
    </aside>
  );
}

export default function Example() {
  return (
    <>
      <label>
        Document title <input value="Contract" />
      </label>
      <Ariakit.Portal preserveTabOrder>
        <AttachmentPreview />
      </Ariakit.Portal>
      <button>Save document</button>
      <Ariakit.Toolbar aria-label="Editor tools">
        <Ariakit.ToolbarItem>Bold</Ariakit.ToolbarItem>
        <Ariakit.ToolbarContainer role="group" aria-label="Signature pad">
          <iframe
            title="Signature pad"
            srcdoc="<button>Clear signature</button>"
          />
        </Ariakit.ToolbarContainer>
      </Ariakit.Toolbar>
    </>
  );
}
