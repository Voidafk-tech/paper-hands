"use client";

import { useEffect, useState } from "react";
import { useStore } from "./store";

/** True once the saved account has loaded from this browser, so the first render matches the server. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (useStore.persist.hasHydrated()) setHydrated(true);
    return useStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);
  return hydrated;
}
