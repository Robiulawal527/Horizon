"use client"; // WebGL creation and recovery happen only in the browser.
import { Component, useEffect } from "react"; // An error boundary catches real renderer failures, not hidden canvas fallback content.
import type { ReactNode } from "react"; // Describe nested scene content without importing a runtime renderer.
import { useGame } from "@/lib/store"; // Report an actual graphics failure to the briefing.
function GraphicsFallback() {
  useEffect(() => {
    useGame
      .getState()
      .set({
        aiStatus:
          "3D graphics unavailable · enable WebGL or use a supported desktop browser",
        playing: false,
      }); // An invisible game must never keep running.
  }, []); // Report once for this failed scene instance.
  return (
    <div className="graphics-fallback" role="alert">
      <h2>3D graphics are unavailable</h2>
      <p>
        Use a desktop browser with WebGL enabled. The Algorithm Arena and
        measured dashboard remain available.
      </p>
    </div>
  ); // Preserve useful alternatives after a genuine error.
}
export default class GraphicsBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }; // A normal canvas is assumed healthy until it actually throws.
  static getDerivedStateFromError() {
    return { failed: true };
  } // React calls this only for a real descendant rendering failure.
  render() {
    return this.state.failed ? <GraphicsFallback /> : this.props.children;
  } // Do not mount side-effectful fallback content as a hidden canvas child.
}
