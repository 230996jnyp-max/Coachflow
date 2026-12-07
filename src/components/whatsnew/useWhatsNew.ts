"use client";

import { useMemo } from "react";
import { useTourWho } from "@/components/tour/useTourWho";
import { newsFor, unseenNews } from "@/lib/whatsNew";

/** What's new for the signed-in person: every entry that applies to them, and the ones that are new to them (for the dot and popup). */
export function useWhatsNew() {
  const { user, who } = useTourWho();
  const seenKey = (user?.prefs?.news ?? []).join(",");
  const since = user?.createdAt ? user.createdAt.slice(0, 10) : "";
  const items = useMemo(() => newsFor(who), [who]);
  const unseen = useMemo(() => unseenNews(who, seenKey ? seenKey.split(",") : [], since), [who, seenKey, since]);
  return { user, who, items, unseen };
}
