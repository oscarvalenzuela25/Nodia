import { GlobalStyles } from "@mui/material";
import { useEffect, useEffectEvent, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import type { Driver, DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { diagramNotice } from "../../../library/application/feedback";
import { tourStyles } from "./styles";

const targets = {
  welcome: ["create", "library", "import"],
  editor: ["table", "link", "dbml"],
} as const;

interface WorkspaceTourProps {
  surface: keyof typeof targets;
  initialStep?: number;
  shouldStart?: () => boolean;
  onStarted?: () => void;
  onClose: () => void;
  returnFocus: RefObject<HTMLButtonElement | null>;
}

export default function WorkspaceTour({ surface, initialStep = 1, shouldStart, onStarted, onClose, returnFocus }: WorkspaceTourProps) {
  const { t } = useTranslation("editor");
  const close = useEffectEvent(onClose);
  const allowed = useEffectEvent(() => shouldStart?.() ?? true);
  const started = useEffectEvent(() => onStarted?.());

  useEffect(() => {
    let mounted = true;
    let tour: Driver | undefined;

    void import("driver.js").then(({ driver }) => {
      if (!mounted) return;
      if (!allowed()) {
        close();
        return;
      }
      const steps: DriveStep[] = [];
      let start = 0;
      for (const [index, target] of targets[surface].entries()) {
        const selector = `[data-tour-target="${target}"]`;
        if (!document.querySelector(selector)?.getClientRects().length) continue;
        if (index < initialStep - 1) start = steps.length + 1;
        steps.push({
          element: selector,
          popover: {
            side: "bottom",
            align: "start",
            title: t(`tour_steps.${target}.title`),
            description: t(`tour_steps.${target}.content`),
          },
        });
      }
      if (!steps.length) {
        close();
        return;
      }

      tour = driver({
        steps,
        animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        stagePadding: 5,
        stageRadius: 4,
        popoverOffset: 12,
        popoverClass: "nodia-editor-tour",
        overlayOpacity: 0.65,
        showProgress: true,
        progressText: t("tour_step", { step: "{{current}}", total: "{{total}}" }),
        nextBtnText: t("next"),
        prevBtnText: t("previous"),
        doneBtnText: t("done"),
        closeBtnLabel: t("close"),
        onDestroyed: () => {
          if (!mounted) return;
          close();
          requestAnimationFrame(() => returnFocus.current?.focus({ preventScroll: true }));
        },
      });
      tour.drive(Math.min(start, steps.length - 1));
      if (tour.isActive()) started();
    }).catch(() => {
      if (!mounted) return;
      tour?.destroy();
      sileo.error(diagramNotice(t("tour_load_error")));
      close();
    });

    return () => {
      mounted = false;
      tour?.destroy();
    };
  }, [initialStep, returnFocus, surface, t]);

  return <GlobalStyles styles={tourStyles} />;
}
