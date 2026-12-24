import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import WorkspaceRoute from "../../../routes/WorkspaceRoute";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

it("retries a failed workspace chunk while preserving the shell", async () => {
  const loadPage = vi.fn()
    .mockRejectedValueOnce(new TypeError("chunk unavailable"))
    .mockResolvedValueOnce({ default: () => <h1>Loaded workspace</h1> });
  const user = userEvent.setup();

  render(
    <main id="workspace-content" tabIndex={-1}>
      <button type="button">Preferences</button>
      <WorkspaceRoute kind="home" loadPage={loadPage} />
    </main>,
  );

  const preferences = screen.getByRole("button", { name: "Preferences" });
  expect((await screen.findByRole("alert")).textContent).toBe("chunk_error");
  await user.click(screen.getByRole("button", { name: "retry" }));

  expect((await screen.findByRole("heading", { name: "Loaded workspace" })).textContent).toBe("Loaded workspace");
  expect(screen.getByRole("button", { name: "Preferences" })).toBe(preferences);
  expect(document.activeElement).toBe(screen.getByRole("main"));
  expect(loadPage).toHaveBeenCalledTimes(2);
});

it("leaves the keyboard on the preferences when a retry finishes after focus moved", async () => {
  let finishRetry: (() => void) | undefined;
  const loadPage = vi.fn()
    .mockRejectedValueOnce(new TypeError("chunk unavailable"))
    .mockImplementationOnce(() => new Promise((resolve) => {
      finishRetry = () => resolve({ default: () => <h1>Loaded workspace</h1> });
    }));
  const user = userEvent.setup();

  render(
    <main id="workspace-content" tabIndex={-1}>
      <button type="button">Preferences</button>
      <WorkspaceRoute kind="home" loadPage={loadPage} />
    </main>,
  );

  await user.click(await screen.findByRole("button", { name: "retry" }));
  const preferences = screen.getByRole("button", { name: "Preferences" });
  await user.click(preferences);
  await act(() => finishRetry?.());

  expect(await screen.findByRole("heading", { name: "Loaded workspace" })).toBeVisible();
  expect(preferences).toHaveFocus();
});
