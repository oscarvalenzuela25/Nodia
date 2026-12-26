import { useState } from "react";
import { Button } from "@mui/material";
import { render, screen, waitForElementToBeRemoved } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import CalendarDrawer from "../../../../../modules/teacher/components/StudyCalendar/CalendarDrawer";

function OpenDay() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return <>
    <Button onClick={() => setOpen(true)}>Día 1</Button>
    {open && <CalendarDrawer title="Jornada sintética" description="Calendario sintético"
      actions={<Button onClick={close}>Listo</Button>} onClose={close}>
      <p>Detalle de jornada</p>
    </CalendarDrawer>}
  </>;
}

describe("CalendarDrawer", () => {
  it("focuses close, keeps footer actions in the named dialog and returns focus on Escape", async () => {
    const user = userEvent.setup();
    render(<OpenDay />);
    const trigger = screen.getByRole("button", { name: "Día 1" });
    await user.click(trigger);
    const drawer = screen.getByRole("dialog", { name: "Jornada sintética" });
    expect(drawer).toHaveAccessibleDescription("Calendario sintético");
    expect(drawer).toContainElement(screen.getByRole("button", { name: "Listo" }));
    expect(screen.getByRole("button", { name: "Cerrar panel" })).toHaveFocus();
    const dismissed = waitForElementToBeRemoved(drawer);
    await user.keyboard("{Escape}");
    await dismissed;
    expect(trigger).toHaveFocus();
  });
});
