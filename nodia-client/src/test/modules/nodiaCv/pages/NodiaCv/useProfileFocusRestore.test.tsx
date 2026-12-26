import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { profileActionId } from "../../../../../modules/nodiaCv/components/ProfilesList/profileActions";
import { useProfileFocusRestore } from "../../../../../modules/nodiaCv/pages/NodiaCv/useProfileFocusRestore";

function Profiles({ waiting, removed = false }: { waiting: boolean; removed?: boolean }) {
  const { listRef, titleRef, returnTo } = useProfileFocusRestore(waiting);
  return (
    <>
      <h2 ref={titleRef} tabIndex={-1}>Profiles</h2>
      <div ref={listRef} id="profiles">
        {!removed && <button id={profileActionId("profiles", "record", "edit")} disabled={waiting}>Edit record</button>}
      </div>
      <button onClick={() => returnTo({ id: "record", action: "edit" })}>Finish edit</button>
    </>
  );
}

it("restores the same record after the profile list revalidates", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Profiles waiting />);
  await user.click(screen.getByRole("button", { name: "Finish edit" }));
  expect(screen.getByRole("button", { name: "Edit record" })).not.toHaveFocus();
  rerender(<Profiles waiting={false} />);
  await waitFor(() => expect(screen.getByRole("button", { name: "Edit record" })).toHaveFocus());
});

it("uses the heading when the original record is gone", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<Profiles waiting />);
  await user.click(screen.getByRole("button", { name: "Finish edit" }));
  rerender(<Profiles waiting={false} removed />);
  await waitFor(() => expect(screen.getByRole("heading", { name: "Profiles" })).toHaveFocus());
});
