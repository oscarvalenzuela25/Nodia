import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useImperativeHandle, useRef, type Ref } from "react";
import { expect, it, vi } from "vitest";
import type { CvGenerationHandle } from "../../../../../modules/nodiaCv/components/CvGeneration/CvGeneration";
import type { CvVersionSummary } from "../../../../../modules/nodiaCv/infrastructure/pdfVersions";
import NodiaCv from "../../../../../modules/nodiaCv/pages/NodiaCv/NodiaCv";

const version: CvVersionSummary = {
  id: "875d1570-b160-40a4-8ec0-09215cd436de",
  version_number: 11,
  profile_name: "Perfil de prueba",
  vacancy_title: null,
  vacancy_company: null,
  language: "es",
  template: "editorial",
  created_at: "2026-12-18T12:00:00.000Z",
};

vi.mock("../../../../../modules/nodiaCv/infrastructure/profiles", () => ({
  profileAccessDenied: () => false,
  useProfiles: () => ({}),
  useProfileDetail: () => ({}),
  useWriteProfile: () => ({}),
}));

vi.mock("../../../../../modules/nodiaCv/components/CvGeneration/CvGeneration", () => ({
  default: () => null,
}));

vi.mock("../../../../../modules/nodiaCv/components/CvSavedVersions", () => ({
  default: ({ onEdit, returnTarget }: {
    onEdit: (version: CvVersionSummary, language: "es", page: number) => void;
    returnTarget?: { id: string; page: number };
  }) => <>
    <button onClick={() => onEdit(version, "es", 2)}>Editar CV de prueba</button>
    {returnTarget && <output>{returnTarget.page} · {returnTarget.id}</output>}
  </>,
}));

vi.mock("../../../../../modules/nodiaCv/components/CvGeneration/CvSavedEditor", () => ({
  default: function SavedEditor({ onBack, ref }: { onBack: () => void; ref: Ref<CvGenerationHandle> }) {
    const confirming = useRef(false);
    useImperativeHandle(ref, () => ({
      leave: (action: () => void) => { if (!confirming.current) action(); },
    }));
    return <button onClick={() => {
      confirming.current = true;
      onBack();
      confirming.current = false;
    }}>Guardar y volver</button>;
  },
}));

it("returns to the original version page while completing the editor's exit guard", async () => {
  const user = userEvent.setup();
  render(<NodiaCv />);
  await user.click(screen.getByRole("tab", { name: "CV guardados" }));
  await user.click(screen.getByRole("button", { name: "Editar CV de prueba" }));
  await user.click(screen.getByRole("button", { name: "Guardar y volver" }));
  expect(screen.getByRole("tab", { name: "CV guardados" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("status")).toHaveTextContent(`2 · ${version.id}`);
});
