"use client";

import { useEffect, useState } from "react";
import { supabase, todayIST } from "@/lib/supabase";

/**
 * Returns today's attendance count, live-updated during the prayer window
 * (5:45 – 6:30 AM IST). Outside the window, fetches once on mount and stops.
 *
 * Uses Supabase Realtime (postgres_changes) so no polling load on the DB.
 * Falls back to a single REST count on mount to seed the initial number.
 */
export function useLiveCount(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const fetchInitial = async () => {
      const { count: c } = await supabase
        .from("attendance")
        .select("*", { count: "exact", head: true })
        .eq("date", todayIST());
      if (!cancelled) setCount(c || 0);
    };
    fetchInitial();

    // Only subscribe to realtime updates during prayer window — saves message quota.
    const isPrayerWindow = (): boolean => {
      const nowIst = new Date(
        new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
      );
      const mins = nowIst.getHours() * 60 + nowIst.getMinutes();
      return mins >= 345 && mins <= 390; // 5:45 AM – 6:30 AM IST
    };

    if (!isPrayerWindow()) return () => { cancelled = true; };

    const today = todayIST();
    const channel = supabase
      .channel(`attendance-${today}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "attendance",
          filter: `date=eq.${today}`,
        },
        () => {
          if (!cancelled) setCount((c) => c + 1);
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  return count;
}
