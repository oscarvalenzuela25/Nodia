import { useEffect, useState } from "react";
import { browserRepository } from "../../../library/application/documents";

const welcomeTourKey = "nodia-db-welcome-tour-seen";

function isUnseen() {
  try {
    return localStorage.getItem(welcomeTourKey) !== "true";
  } catch {
    return false;
  }
}

export function canStartAutomaticTour() {
  return document.visibilityState === "visible" && document.activeElement === document.body && isUnseen();
}

export function markWelcomeTourSeen() {
  try {
    localStorage.setItem(welcomeTourKey, "true");
  } catch {
    // Closing the tour still ends it for this visit if storage is unavailable.
  }
}

type Tour = "pending" | "automatic" | "manual" | null;

export function useWelcomeTour(eligible: boolean) {
  const [tour, setTour] = useState<Tour>("pending");

  useEffect(() => {
    if (tour !== "pending" || !eligible) return;
    let active = true;
    let checking = false;
    const check = async () => {
      if (checking || !canStartAutomaticTour()) return;
      checking = true;
      try {
        const returning = await browserRepository.hasDocuments();
        if (active && !returning && canStartAutomaticTour()) {
          setTour((current) => current === "pending" ? "automatic" : current);
        }
      } catch {
        // If the library cannot be checked, the manual entry remains available.
      } finally {
        checking = false;
      }
    };
    const onVisibility = () => { void check(); };
    document.addEventListener("visibilitychange", onVisibility);
    void check();
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [eligible, tour]);

  return {
    mode: tour,
    open: () => setTour("manual"),
    close: () => setTour(null),
  };
}
