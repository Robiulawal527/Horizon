"use client";
import dynamic from "next/dynamic";
const App = dynamic(() => import("@/components/App"), {
  ssr: false,
  loading: () => <div className="boot">INITIALIZING DEADZONE</div>,
});
export default function Page() {
  return <App />;
}
