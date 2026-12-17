import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase";

/** Chrome's install offer; not in the DOM typings. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let offer: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iPhone Safari has no install offer: the visitor adds the site by hand. */
const iphoneSafari = () =>
  /iPhone|iPod/.test(navigator.userAgent) &&
  !/CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram/.test(navigator.userAgent) &&
  /Safari/.test(navigator.userAgent);

export type InstallState = "button" | "ios-hint" | "none";

const state = (): InstallState => {
  if (standalone()) return "none";
  if (offer) return "button";
  return iphoneSafari() ? "ios-hint" : "none";
};

export function useInstallState(): InstallState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    state,
    () => "none"
  );
}

export async function install() {
  if (!offer) return;
  const current = offer;
  await current.prompt();
  await current.userChoice;
  offer = null; // an offer can be used once
  changed();
}

/** Call once, before rendering: the browser may offer installation very early. */
export function startPwa() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    offer = event as InstallPromptEvent;
    changed();
  });
  window.addEventListener("appinstalled", () => {
    offer = null;
    changed();
  });

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  });
  supabase.auth.onAuthStateChange((event) => {
    if (event !== "SIGNED_OUT") return;
    const worker = navigator.serviceWorker.controller;
    if (worker) worker.postMessage({ type: "LOGOUT" });
    else void caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n))));
  });
}
