import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { afterEach, expect, it, vi } from "vitest";
import { mainInstance } from "../../../../../../../../config/api";
import { PrivacyTransitionDialog } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Privacy/PrivacyDialogs";
import type { PrivacySummary } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Privacy/schemas";
import useAuthStore from "../../../../../../../../store/authStore";
import i18n from "../../../../../../../../translate";

vi.mock("sileo", () => ({ sileo: { error: vi.fn(), success: vi.fn() } }));
afterEach(() => vi.restoreAllMocks());

const key = (entry: string) => i18n.t("business:ecommerce.privacy_" + entry);
const request: PrivacySummary = {
  businessId: "2719e615-9451-42e1-bce7-3d396973fc4a",
  storeId: "a5b1aa06-305d-4ff7-9f41-ce4a24af7939",
  requestId: "8bf68bdb-1e15-40bb-9dd5-3c6778e402eb",
  kind: "restriction",
  state: "in_review",
  decision: null,
  version: "3",
  responsibleId: "42",
  recordedAt: "2026-12-12T00:00:00.000Z",
  dueAt: "2026-12-15T00:00:00.000Z",
};

it("keeps confirmation and evidence after a stale transition and shows the resolved revision", async () => {
  const actorId = "42";
  useAuthStore.getState().login({
    token: "synthetic-token", expiresAt: Date.now() + 60_000, user: { id: actorId, name: "QA" },
  });
  const scope = {
    businessId: request.businessId, storeId: request.storeId, actorId, sessionVersion: useAuthStore.getState().sessionVersion,
  };
  const error = new AxiosError("Stale privacy revision");
  Object.assign(error, { response: { status: 409, data: { code: "VERSION_CONFLICT", message: "business:ecommerce.version_conflict" } } });
  const write = vi.spyOn(mainInstance, "request").mockRejectedValueOnce(error);
  const onSaved = vi.fn();
  const onClose = vi.fn();
  const review = vi.fn().mockResolvedValue({ ...request, state: "decision_recorded", decision: "proceed", version: "4" });
  const user = userEvent.setup();
  render(<QueryClientProvider client={new QueryClient()}>
    <PrivacyTransitionDialog scope={scope} disabled={false} request={request} action="decide"
      onSaved={onSaved} onClose={onClose} review={review} />
  </QueryClientProvider>);
  await user.click(screen.getByRole("button", { name: key("decision") }));
  await user.click(await screen.findByRole("option", { name: key("decision_proceed") }));
  await user.click(screen.getByRole("button", { name: key("reason") }));
  await user.click(await screen.findByRole("option", { name: key("reason_scope_confirmed") }));
  const evidence = screen.getByLabelText(key("evidence_reference"), { exact: false });
  const ref = "4a31fee7-4068-46b8-a38a-4bb5a773f994";
  await user.type(evidence, ref);
  await user.click(screen.getByRole("button", { name: key("action_decide") }));
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
  const refresh = await screen.findByRole("button", { name: i18n.t("business:ecommerce.review_current") });
  expect(evidence).toHaveValue(ref);
  expect(write).toHaveBeenCalledWith(expect.objectContaining({
    data: {
      businessId: scope.businessId, expectedVersion: "3", action: "decide",
      reason: "scope_confirmed", decision: "proceed", evidenceReference: ref,
    },
    url: expect.stringContaining(scope.storeId + "/privacy-requests/" + request.requestId + "/transitions"),
  }));
  await user.click(refresh);
  expect(await screen.findByText(i18n.t("business:ecommerce.privacy_revision_status", {
    version: "4", state: key("state_decision_recorded"),
  }))).toBeVisible();
  expect(evidence).toHaveValue(ref);
  expect(write).toHaveBeenCalledTimes(1);
  expect(onSaved).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});
