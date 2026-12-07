"use client";

import { useSyncExternalStore } from "react";

/** Optional features that are switched on in this deployment (GET /api/features). Off until the answer arrives. */
export interface Features {
  consults: boolean;
}

const OFF: Features = { consults: false };
let current: Features = OFF;
let started = false;
const listeners = new Set<() => void>();

function load() {
  if (started) return;
  started = true;
  fetch("/api/features")
    .then((r) => (r.ok ? r.json() : null))
    .then((j: Partial<Features> | null) => {
      if (!j) return;
      current = { consults: j.consults === true };
      listeners.forEach((l) => l());
    })
    .catch(() => undefined);
}

/** Asked once per page load and shared by everything that needs it. */
export function useFeatures(): Features {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      load();
      return () => {
        listeners.delete(l);
      };
    },
    () => current,
    () => OFF,
  );
}
