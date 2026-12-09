"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const DEFAULT_AUTO_LOCK_MS = 3 * 60 * 1000; // 3 minutes

/**
 * Global security hook providing:
 * 1. 3-minute user inactivity auto-lock that purges decrypted React state.
 * 2. `visibilitychange` anti-shoulder-surfing privacy shield that immediately
 *    masks sensitive fields when switching tabs or minimizing the window.
 */
export function useVaultAutoLock({
  isUnlocked,
  timeoutMs = DEFAULT_AUTO_LOCK_MS,
  onAutoLock,
}) {
  const [secondsRemaining, setSecondsRemaining] = useState(
    Math.ceil(timeoutMs / 1000),
  );
  const [isScreenBlurred, setIsScreenBlurred] = useState(false);
  const lastActivityRef = useRef(Date.now());
  const onAutoLockRef = useRef(onAutoLock);

  useEffect(() => {
    onAutoLockRef.current = onAutoLock;
  }, [onAutoLock]);

  const resetActivityTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setSecondsRemaining(Math.ceil(timeoutMs / 1000));
  }, [timeoutMs]);

  const dismissScreenBlur = useCallback(() => {
    setIsScreenBlurred(false);
    lastActivityRef.current = Date.now();
  }, []);

  // 3-minute inactivity timer
  useEffect(() => {
    if (!isUnlocked) {
      setSecondsRemaining(Math.ceil(timeoutMs / 1000));
      return undefined;
    }

    lastActivityRef.current = Date.now();
    setSecondsRemaining(Math.ceil(timeoutMs / 1000));

    const activityEvents = [
      "mousemove",
      "keydown",
      "mousedown",
      "touchstart",
      "scroll",
    ];

    const handleActivity = () => {
      lastActivityRef.current = Date.now();
    };

    for (const evt of activityEvents) {
      window.addEventListener(evt, handleActivity, { passive: true });
    }

    const intervalId = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = Math.max(0, Math.ceil((timeoutMs - elapsed) / 1000));
      setSecondsRemaining(remaining);

      if (elapsed >= timeoutMs) {
        if (typeof onAutoLockRef.current === "function") {
          onAutoLockRef.current("INACTIVITY_TIMEOUT");
        }
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
      for (const evt of activityEvents) {
        window.removeEventListener(evt, handleActivity);
      }
    };
  }, [isUnlocked, timeoutMs]);

  // Anti-shoulder-surfing blur on tab switch / minimize
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsScreenBlurred(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return {
    secondsRemaining,
    isScreenBlurred,
    dismissScreenBlur,
    resetActivityTimer,
  };
}
