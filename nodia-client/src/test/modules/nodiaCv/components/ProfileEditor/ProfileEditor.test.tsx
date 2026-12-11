import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ProfileEditor from "../../../../../modules/nodiaCv/components/ProfileEditor/ProfileEditor";
import { emptyProfile } from "../../../../../modules/nodiaCv/infrastructure/profileSchema";
import i18n from "../../../../../translate";

const values = { ...emptyProfile, profile_name: "Frontend", full_name: "Alex López" };

it("preserves editable profile fields after a confirmed local write failure", async () => {
  const user = userEvent.setup();
  const onSave = vi.fn().mockRejectedValueOnce(new Error("quota")).mockResolvedValueOnce(undefined);
  render(<ProfileEditor title="Perfil local" values={values} onClose={vi.fn()} onSave={onSave}
    describeFailure={() => ({ message: "Almacenamiento lleno" })} />);

  const field = screen.getByRole("textbox", { name: /^Nombre del perfil/ });
  await user.type(field, " local");
  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Almacenamiento lleno");
  expect(field).toHaveValue("Frontend local");
  expect(field).toBeEnabled();
  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
});

it("adds an optional reference with an accessible phone error and an unchecked PDF setting", async () => {
  await i18n.changeLanguage("es");
  const user = userEvent.setup();
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<ProfileEditor title="Perfil de prueba" values={values} onClose={vi.fn()} onSave={onSave} />);

  const references = within(screen.getByRole("region", { name: "Referencias laborales" }));
  await user.click(references.getByRole("button", { name: "Agregar referencia" }));
  const name = references.getByRole("textbox", { name: /^Nombre y apellidos/ });
  await waitFor(() => expect(name).toHaveFocus());
  await user.type(name, "Persona de referencia");
  const phone = references.getByRole("textbox", { name: /^Teléfono/ });
  const include = references.getByRole("checkbox", { name: "Incluir en el CV general" });
  expect(phone).toHaveAttribute("type", "tel");
  expect(include).not.toBeChecked();
  await user.type(phone, "123");
  expect(phone).not.toHaveAttribute("aria-invalid", "true");
  await user.tab();
  expect(phone).toHaveAttribute("aria-invalid", "true");
  expect(phone).toHaveAccessibleDescription("Escribe un teléfono válido de 6 a 20 dígitos.");

  await user.clear(phone);
  await user.type(phone, "+1 (202) 555-0100");
  await user.click(include);
  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    work_references: [{ full_name: "Persona de referencia", phone: "+1 (202) 555-0100", include_in_general_cv: true }],
  }), expect.objectContaining({ requestKey: expect.any(String) }));
});

describe("ProfileEditor field help", () => {
  it("dismisses help with Escape before triggering the profile discard prompt", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSave = vi.fn();
    render(<ProfileEditor title="Perfil de prueba" values={values} onClose={onClose} onSave={onSave} />);

    const field = screen.getByRole("textbox", { name: /^Nombre del perfil/ });
    await user.type(field, " Senior");
    await user.tab({ shift: true });

    const help = screen.getByRole("button", { name: "Ayuda sobre Nombre del perfil" });
    const tooltip = await screen.findByRole("tooltip");
    expect(help).toHaveFocus();
    expect(tooltip).toHaveTextContent("Usa un nombre para distinguir este perfil de otros, como «Frontend Senior».");
    expect(help).toHaveAccessibleDescription(tooltip.textContent ?? "");

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(field).toHaveValue("Frontend Senior");
    expect(help).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(await screen.findByRole("tooltip")).toBeVisible();
    await user.tab();
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
    expect(field).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("adds help to repeated fields and distinguishes the two English status inputs", async () => {
    await i18n.changeLanguage("en");
    const user = userEvent.setup();
    const profile = {
      ...values,
      experiences: [{ company: "Example company", position: "Engineer", highlights: [], technologies: [] }],
      projects: [{ name: "Example project", contributions: [], technologies: [] }],
      skill_areas: [{ name: "Web", skills: [] }],
      education: [{ title: "Degree", institution: "Example university" }],
      certifications: [{ name: "Example certification" }],
      languages: [{ language: "Spanish" }],
      additional_sections: [{ title: "Volunteering", lines: [] }],
    };
    render(<ProfileEditor title="Test profile" values={profile} onClose={vi.fn()} onSave={vi.fn()} />);

    const helpButtons = screen.getAllByRole("button", { name: /^Help for / });
    expect(helpButtons).toHaveLength(46);
    const experience = within(screen.getByRole("region", { name: "Work experience" }));
    const project = within(screen.getByRole("region", { name: "Projects" }));

    const experienceHelp = experience.getByRole("button", { name: "Help for Status" });
    await user.hover(experienceHelp);
    const experienceTooltip = await screen.findByRole("tooltip");
    expect(experienceTooltip).toHaveTextContent(i18n.t("nodiaCv:field_help.experiences.status"));
    expect(experienceHelp).toHaveAccessibleDescription(experienceTooltip.textContent ?? "");
    await user.unhover(experienceHelp);
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());

    const projectHelp = project.getByRole("button", { name: "Help for Status" });
    await user.click(projectHelp);
    const projectTooltip = await screen.findByRole("tooltip");
    expect(projectTooltip).toHaveTextContent(i18n.t("nodiaCv:field_help.projects.status"));
    expect(projectHelp).toHaveAccessibleDescription(projectTooltip.textContent ?? "");
    await user.unhover(projectHelp);
    expect(projectHelp).toHaveAttribute("aria-expanded", "true");
    expect(projectTooltip).toBeVisible();
    await user.click(screen.getByRole("textbox", { name: /^Profile name/ }));
    await waitFor(() => expect(screen.queryByRole("tooltip")).not.toBeInTheDocument());
  });
});

it("copies the visible language into a new tab and keeps independent unsaved edits", async () => {
  await i18n.changeLanguage("es");
  const user = userEvent.setup();
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<ProfileEditor title="Perfil de prueba" values={{
    ...values, experiences: [{ company: "Ejemplo", position: "Ingeniería", highlights: [], technologies: [] }],
  }} onClose={vi.fn()} onSave={onSave} />);

  const spanish = screen.getByRole("tab", { name: "Español" });
  await user.click(screen.getByRole("button", { name: "Agregar Inglés" }));
  const english = screen.getByRole("tab", { name: "Inglés" });
  expect(english).toHaveAttribute("aria-selected", "true");
  const job = () => within(screen.getByRole("region", { name: "Experiencia laboral" })).getByRole("textbox", { name: /^Cargo/ });
  expect(job()).toHaveValue("Ingeniería");
  await user.clear(job());
  await user.type(job(), "Engineer");

  await user.click(spanish);
  expect(job()).toHaveValue("Ingeniería");
  await user.click(english);
  expect(job()).toHaveValue("Engineer");
  await user.click(spanish);
  await user.click(screen.getByRole("button", { name: "Quitar Español" }));
  expect(screen.queryByRole("tab", { name: "Español" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Quitar Inglés" })).not.toBeInTheDocument();
  expect(job()).toHaveValue("Engineer");

  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    content_language: "en", translations: {}, experiences: [expect.objectContaining({ position: "Engineer" })],
  }), expect.any(Object));
});
