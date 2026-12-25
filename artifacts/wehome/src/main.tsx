import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { startPwa } from "./pwa/pwa";

startPwa();

createRoot(document.getElementById("root")!).render(<App />);

// Vercel Web Analytics: page views only (no cookie, no custom events, no personal data). It starts once the page has loaded, so it
// never competes with the first paint. It only reports from a Vercel deployment with Web Analytics switched on; elsewhere it does nothing.
const startAnalytics = () => void import("@vercel/analytics").then((m) => m.inject());
if (document.readyState === "complete") startAnalytics();
else window.addEventListener("load", startAnalytics, { once: true });
