import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FinanceCaseDialog } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/FinanceCaseDialog";
import type { ReconciliationCase } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/schemas";

const write = vi.hoisted(() => ({
  save: vi.fn(), retry: vi.fn(), clearError: vi.fn(), disabled: false, pending: false,
  uncertain: false, error: {} as { code?: string }, message: undefined as string | undefined,
}));

vi.mock("../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/hooks/useEcommerceWrite", () => ({ useEcommerceWrite: () => write }));

const scope = { businessId: "business", storeId: "store", actorId: "7", sessionVersion: 2 };
const base: ReconciliationCase = {
  caseId: "case", version: "12", status: "open", orderNumber: "2", caseKind: "amount_mismatch",
  createdAt: "2026-12-12T23:10:00Z", importId: "import", connectionId: "account", environment: "lab",
  kind: "capture", line: 3, expectedAmount: "100", expectedCurrency: "CLP", observedAmount: "110",
  observedCurrency: "CLP", lastObservation: null, entryKey: "QA-ENTRY", batchId: "QA-BATCH",
  error: null, attempt: null, latestDecision: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  write.uncertain = false;
  write.error = {};
  write.message = undefined;
});

describe("reconciliation confirmation", () => {
  it("preserves the reason and requires another confirmation when the current case revision replaces the one reviewed", async () => {
    const user = userEvent.setup();
    const revised = { ...base, version: "13", expectedAmount: "105" };
    const refresh = vi.fn().mockResolvedValue(revised);
    const onClose = vi.fn();
    const onSaved = vi.fn();
    const props = { scope, openedVersion: base.version, disabled: false, refresh, onClose, onSaved };
    write.save.mockResolvedValue({ caseId: base.caseId, version: "14", status: "open" });
    const view = render(<FinanceCaseDialog {...props} item={base} />);
    await user.type(screen.getByRole("textbox", { name: /Motivo/ }), "Comparado con el extracto");
    view.rerender(<FinanceCaseDialog {...props} item={revised} />);
    const submit = screen.getByRole("button", { name: "Registrar decisión" });
    expect(submit).toBeDisabled();
    expect(write.save).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Revisar versión vigente" }));
    await waitFor(() => expect(submit).toBeEnabled());
    expect(screen.getByRole("textbox", { name: /Motivo/ })).toHaveValue("Comparado con el extracto");
    await user.click(submit);
    expect(write.save).toHaveBeenCalledWith(expect.objectContaining({
      body: expect.objectContaining({ decision: "reobserve", expectedVersion: "13", reason: "Comparado con el extracto" }),
    }));
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});
