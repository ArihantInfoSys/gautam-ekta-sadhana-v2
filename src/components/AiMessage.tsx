"use client";

import { useEffect, useState } from "react";
import { useLiveCount } from "@/hooks/useLiveCount";

function isPrayerWindow(): boolean {
  const nowIst = new Date(
    new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
  );
  const mins = nowIst.getHours() * 60 + nowIst.getMinutes();
  return mins >= 345 && mins <= 390; // 5:45 AM – 6:30 AM IST
}

export default function AiMessage() {
  const count = useLiveCount();
  const [active, setActive] = useState(false);

  useEffect(() => {
    const tick = () => setActive(isPrayerWindow());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const message =
    count === 0
      ? "आज का पहला साधक बनें!"
      : `आज ${count} साधक एक साथ जुड़े — यह एकता की शक्ति है।`;

  return (
    <div className="fade-in text-center py-2">
      <p
        className={`text-sm font-medium italic ${
          active ? "text-saffron-dark animate-pulse" : "text-saffron-dark"
        }`}
      >
        {active && count > 0 ? `🙏 अभी ${count} साधक जुड़े हैं` : message}
      </p>
    </div>
  );
}
