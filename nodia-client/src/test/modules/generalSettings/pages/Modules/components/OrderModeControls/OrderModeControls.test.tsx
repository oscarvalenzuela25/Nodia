import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import OrderModeControls, {
  OrderInstructions,
} from "../../../../../../../modules/generalSettings/pages/Modules/components/OrderModeControls";

function Fixture({
  isOrdering,
  disabled,
  onToggle,
}: {
  isOrdering: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <OrderModeControls
        isOrdering={isOrdering}
        disabled={disabled}
        onToggle={onToggle}
      />
      <OrderInstructions active={isOrdering} />
    </>
  );
}

describe("OrderModeControls", () => {
  it("exposes ordering instructions after activation and keeps the same button for exit", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const view = render(
      <Fixture isOrdering={false} disabled={false} onToggle={onToggle} />,
    );
    const button = screen.getByRole("button", { name: "Ordenar" });
    expect(button).not.toHaveAccessibleDescription();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onToggle).toHaveBeenCalledTimes(1);

    view.rerender(<Fixture isOrdering disabled={false} onToggle={onToggle} />);
    expect(screen.getByRole("button", { name: "Terminar" })).toBe(button);
    expect(button).toHaveAccessibleDescription(
      /inactivos.*Escape cancela el arrastre/i,
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not exit ordering while the button is blocked", () => {
    const onToggle = vi.fn();
    render(<Fixture isOrdering disabled onToggle={onToggle} />);
    const button = screen.getByRole("button", { name: "Terminar" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onToggle).not.toHaveBeenCalled();
  });
});
