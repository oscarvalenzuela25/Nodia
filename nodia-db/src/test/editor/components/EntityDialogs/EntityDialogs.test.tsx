import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import { TypeDialog } from "../../../../modules/editor/components/EntityDialogs";
import { createEmptyDiagram } from "../../../../modules/library/domain/document";
import editor from "../../../../translate/en/editor.json";
import workspace from "../../../../translate/en/workspace.json";

const i18n = createInstance();
await i18n.init({ lng: "en", resources: { en: { editor, workspace } } });

it("validates an unfinished composite field only while editing the composite variant", async () => {
  const user = userEvent.setup();
  const diagram = createEmptyDiagram({ id: "document", database: "postgresql", name: "Sample" });
  const commit = vi.fn(() => true);
  render(
    <I18nextProvider i18n={i18n}>
      <TypeDialog document={diagram} commit={commit} onClose={() => undefined} />
    </I18nextProvider>,
  );
  const dialog = within(screen.getByRole("dialog", { name: editor.type_add }));
  await user.click(dialog.getByRole("button", { name: editor.field_add }));
  await user.click(dialog.getByRole("button", { name: editor.apply }));
  expect(await dialog.findByRole("alert")).toHaveTextContent(editor.field_required);
  expect(dialog.getAllByRole("textbox", { name: editor.name })[1]).toHaveFocus();
  expect(commit).not.toHaveBeenCalled();

  await user.click(dialog.getByRole("combobox", { name: editor.type_kind }));
  await user.click(screen.getByRole("option", { name: editor.type_domain }));
  await user.click(dialog.getByRole("button", { name: editor.apply }));

  await waitFor(() => expect(commit).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    type: "type.save",
    value: expect.objectContaining({ kind: "domain", fields: [] }),
  })));
});
