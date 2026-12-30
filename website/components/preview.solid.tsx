/** @jsxImportSource @solidjs/web */
import { PortalContext } from "@ariakit/solid";
import { Loading } from "solid-js";
import { solidExamples } from "@/build-pages/examples.ts";

interface Props {
  path: string;
  portalRoot: HTMLElement | null;
  css?: string;
}

export function SolidPreviewContent(props: Props) {
  const Component = solidExamples[props.path];
  if (!Component) throw new Error(`Component not found: ${props.path}`);
  return (
    <>
      <Loading fallback={<div>Loading...</div>}>
        <PortalContext value={props.portalRoot}>
          <Component />
        </PortalContext>
      </Loading>
      {props.css && <style>{props.css}</style>}
    </>
  );
}
