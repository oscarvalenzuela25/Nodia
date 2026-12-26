import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FinanceReconciliationView } from "../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/FinanceReconciliationView";

vi.mock("../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/FinanceCases", () => ({
  FinanceCases: () => null,
}));
vi.mock("../../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/Finance/FinanceImports", () => ({
  FinanceImports: () => null,
}));

it("keeps passive notification text from swallowing clicks while reconciliation is mounted", () => {
  const notices = render(
    <div data-sileo-viewport>
      <button type="button" data-sileo-toast data-ready="true" data-testid="passive">
        <span data-sileo-header>Aviso</span>
        <span data-sileo-content data-visible="true" data-testid="description">Detalle</span>
      </button>
      <div data-sileo-toast data-ready="true" data-testid="actionable">
        <span data-sileo-content data-visible="true" data-testid="actionable-description">
          <button type="button" data-sileo-button>Reintentar</button>
        </span>
      </div>
    </div>,
  );
  const view = render(<FinanceReconciliationView
    scope={{ businessId: "business", storeId: "store", actorId: "7", sessionVersion: 2 }}
    capabilities={["finance:read"]} busy={false} timeZone="America/Santiago"
  />);

  expect(screen.getByTestId("passive")).toHaveStyle({ pointerEvents: "none" });
  expect(screen.getByTestId("description")).toHaveStyle({ pointerEvents: "none" });
  expect(screen.getByText("Aviso")).toHaveStyle({ pointerEvents: "auto" });
  expect(screen.getByTestId("actionable-description")).not.toHaveStyle({ pointerEvents: "none" });
  expect(screen.getByRole("button", { name: "Reintentar" })).not.toHaveStyle({ pointerEvents: "none" });

  view.unmount();
  expect(screen.getByTestId("passive")).not.toHaveStyle({ pointerEvents: "none" });
  notices.unmount();
});
