import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import PwaUpdateNotice from "../../pwa/PwaUpdateNotice";
import { usePwaUpdate } from "../../pwa/usePwaUpdate";

vi.mock("../../pwa/usePwaUpdate", () => ({ usePwaUpdate: vi.fn() }));

it("moves focus from the replaced update action to the new-version link and returns it when postponed", () => {
  const recoveryFocus = createRef<HTMLDivElement>();
  const apply = vi.fn().mockResolvedValue(undefined);
  const postpone = vi.fn();
  const view = () => <><PwaUpdateNotice recoveryFocus={recoveryFocus} /><div tabIndex={-1} ref={recoveryFocus}>Page</div></>;
  vi.mocked(usePwaUpdate).mockReturnValue({ state: "idle", available: true, apply, postpone });
  const { rerender } = render(view());
  const action = screen.getByRole("button", { name: "Actualizar ahora" });
  action.focus();
  fireEvent.click(action);
  expect(apply).toHaveBeenCalledOnce();

  vi.mocked(usePwaUpdate).mockReturnValue({ state: "applying", available: true, apply, postpone });
  rerender(view());
  vi.mocked(usePwaUpdate).mockReturnValue({ state: "keep-tab", available: true, apply, postpone });
  rerender(view());
  expect(screen.getByRole("link", { name: "Abrir nueva versión" })).toHaveFocus();

  const later = screen.getByRole("button", { name: "Más tarde" });
  later.focus();
  fireEvent.click(later);
  expect(postpone).toHaveBeenCalledOnce();
  expect(recoveryFocus.current).toHaveFocus();
});
