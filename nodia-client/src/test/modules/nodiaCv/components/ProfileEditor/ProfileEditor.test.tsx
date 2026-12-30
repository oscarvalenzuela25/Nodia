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

it("saves the contact with its country code and keeps the WhatsApp choice separate by language", async () => {
  await i18n.changeLanguage("es");
  const user = userEvent.setup();
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<ProfileEditor title="Perfil de prueba" values={values} onClose={vi.fn()} onSave={onSave} />);

  const country = screen.getByRole("button", { name: "País / prefijo" });
  const whatsapp = screen.getByRole("checkbox", { name: "WhatsApp en CV" });
  const phone = screen.getByRole("textbox", { name: "Teléfono" });
  expect(country).toHaveTextContent("+56");
  expect(country).toHaveAccessibleDescription("+56 Chile");
  expect(whatsapp).not.toBeChecked();
  await user.click(whatsapp);
  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(phone).toHaveAccessibleDescription("Escribe un teléfono internacional válido para mostrar WhatsApp.");
  expect(onSave).not.toHaveBeenCalled();
  await user.type(phone, "923456789");

  await user.click(screen.getByRole("button", { name: "Agregar Inglés" }));
  const english = within(screen.getByRole("tabpanel"));
  const englishPhone = english.getByRole("textbox", { name: "Phone" });
  expect(english.getByRole("checkbox", { name: "WhatsApp on CV" })).not.toBeChecked();
  expect(englishPhone).toHaveValue("923456789");
  await user.clear(englishPhone);
  await user.paste("+1 (202) 555-0111");
  expect(englishPhone).toHaveValue("2025550111");
  expect(english.getByRole("button", { name: "Country / calling code" })).toHaveTextContent("+1");

  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    contact: expect.objectContaining({ phone: "+56923456789", whatsapp_enabled: true }),
    translations: expect.objectContaining({
      en: expect.objectContaining({ contact: expect.objectContaining({ phone: "+12025550111", whatsapp_enabled: undefined }) }),
    }),
  }), expect.any(Object));
});

it("retains optional profile content while excluding it from the CV and lets it be re-enabled", async () => {
  await i18n.changeLanguage("es");
  const user = userEvent.setup();
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<ProfileEditor title="Perfil de prueba" values={{
    ...values,
    main_stack: ["React"],
    contact: { github_url: "https://example.invalid/github", portfolio_url: "https://example.invalid/portafolio" },
    experiences: [
      { company: "Primer empleo", position: "Diseñadora", highlights: [], technologies: ["Figma"] },
      { company: "Segundo empleo", position: "Diseñadora", highlights: [], technologies: ["Affinity"] },
    ],
    projects: [{ name: "Muestra", contributions: [], technologies: ["Penpot"], include_technologies: false }],
  }} onClose={vi.fn()} onSave={onSave} />);

  const stack = screen.getByRole("switch", { name: "Incluir Stack principal en el CV" });
  const stackInput = screen.getByRole("textbox", { name: "Stack principal" });
  expect(stack).toBeChecked();
  expect(stackInput).toBeEnabled();
  stack.focus();
  await user.keyboard(" ");
  expect(stackInput).toBeDisabled();
  expect(stackInput).toHaveValue("React");
  await user.hover(screen.getByRole("button", { name: "Ayuda sobre Stack principal" }));
  expect(await screen.findByRole("tooltip")).toHaveTextContent("el contenido queda guardado en el perfil");

  for (const name of ["GitHub", "Portafolio"]) {
    const toggle = screen.getByRole("switch", { name: `Incluir ${name} en el CV` });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(screen.getByRole("textbox", { name })).toBeDisabled();
  }
  const experience = within(screen.getByRole("region", { name: "Experiencia laboral" }));
  const [firstJob, secondJob] = experience.getAllByRole("switch", { name: "Incluir Tecnologías en el CV" });
  await user.click(firstJob);
  expect(firstJob).not.toBeChecked();
  expect(secondJob).toBeChecked();

  const project = within(screen.getByRole("region", { name: "Proyectos" }));
  const projectToggle = project.getByRole("switch", { name: "Incluir Tecnologías en el CV" });
  const projectInput = project.getByRole("textbox", { name: "Tecnologías" });
  expect(projectInput).toBeDisabled();
  await user.click(projectToggle);
  expect(projectInput).toBeEnabled();
  expect(projectInput).toHaveValue("Penpot");

  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    include_main_stack: false, main_stack: ["React"],
    contact: expect.objectContaining({
      github_url: "https://example.invalid/github", include_github_url: false,
      portfolio_url: "https://example.invalid/portafolio", include_portfolio_url: false,
    }),
    experiences: [
      expect.objectContaining({ include_technologies: false, technologies: ["Figma"] }),
      expect.objectContaining({ technologies: ["Affinity"] }),
    ],
    projects: [expect.objectContaining({ include_technologies: true, technologies: ["Penpot"] })],
  }), expect.any(Object));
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
      content_language: "en" as const,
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
  expect(screen.queryByRole("button", { name: "Quitar Español" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Agregar Inglés" }));
  const english = screen.getByRole("tab", { name: "Inglés" });
  expect(english).toHaveAttribute("aria-selected", "true");
  const job = () => screen.getByRole("textbox", { name: /^(Cargo|Position)/ });
  expect(screen.getByRole("tabpanel")).toHaveAttribute("lang", "en");
  expect(screen.getByRole("region", { name: "Work experience" })).toBeVisible();
  expect(job()).toHaveValue("Ingeniería");
  await user.clear(job());
  await user.type(job(), "Engineer");

  await user.click(spanish);
  expect(job()).toHaveValue("Ingeniería");
  await user.click(english);
  expect(job()).toHaveValue("Engineer");
  const removeSpanish = screen.getByRole("button", { name: "Quitar Español" });
  await user.click(removeSpanish);
  const cancel = within(screen.getByRole("dialog", { name: "Quitar Español" })).getByRole("button", { name: "Cancelar" });
  expect(cancel).toHaveFocus();
  await user.click(cancel);
  await waitFor(() => expect(removeSpanish).toHaveFocus());
  await waitFor(() => expect(job()).toHaveValue("Engineer"));
  await user.click(removeSpanish);
  await user.click(within(screen.getByRole("dialog", { name: "Quitar Español" })).getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(english).toHaveFocus());
  await waitFor(() => expect(job()).toHaveValue("Engineer"));
  expect(screen.queryByRole("tab", { name: "Español" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Quitar Inglés" })).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    content_language: "en", translations: {}, experiences: [expect.objectContaining({ position: "Engineer" })],
  }), expect.any(Object));
});

it("offers two project statuses, clears the end date when restarted and preserves a legacy project", async () => {
  await i18n.changeLanguage("es");
  const user = userEvent.setup();
  const onSave = vi.fn().mockResolvedValue(undefined);
  const legacy = { name: "Sitio antiguo", status: "Publicado", end_month: "2024-12", contributions: [], technologies: [] };
  render(<ProfileEditor title="Perfil de prueba" values={{ ...values, projects: [legacy] }} onClose={vi.fn()} onSave={onSave} />);

  const projects = screen.getByRole("region", { name: "Proyectos" });
  await user.click(within(projects).getByRole("button", { name: "Agregar proyecto" }));
  const [legacyRow, newRow] = projects.querySelectorAll<HTMLElement>("[data-cv-editor-row]");
  const legacyFields = within(legacyRow);
  expect(legacyFields.getByRole("button", { name: "Estado" })).toHaveAccessibleDescription(/Publicado/);
  expect(legacyFields.getByRole("textbox", { name: /^Mes de término/ })).toHaveValue("2024-12");

  const current = within(newRow);
  await user.type(current.getByRole("textbox", { name: /^Nombre/ }), "Sitio nuevo");
  const status = current.getByRole("button", { name: "Estado" });
  expect(status).toHaveTextContent("En progreso");
  expect(current.queryByRole("textbox", { name: /^Mes de término/ })).not.toBeInTheDocument();
  await user.click(status);
  expect(screen.getAllByRole("option")).toHaveLength(2);
  await user.click(screen.getByRole("option", { name: "Terminado" }));
  await user.type(current.getByRole("textbox", { name: /^Mes de término/ }), "2025-08");
  await user.click(status);
  await user.click(screen.getByRole("option", { name: "En progreso" }));
  expect(current.queryByRole("textbox", { name: /^Mes de término/ })).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Agregar Inglés" }));
  const translated = within(screen.getByRole("region", { name: "Projects" }));
  const englishStatus = translated.getAllByRole("button", { name: "Status" })[1];
  expect(englishStatus).toHaveTextContent("In progress");
  await user.click(englishStatus);
  await user.click(screen.getByRole("option", { name: "Finished" }));
  await user.type(translated.getAllByRole("textbox", { name: /^End month/ })[1], "2025-08");

  await user.click(screen.getByRole("button", { name: "Guardar perfil" }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    projects: [expect.objectContaining(legacy), expect.objectContaining({ status: "En progreso", end_month: undefined })],
    translations: { en: expect.objectContaining({
      projects: [expect.objectContaining(legacy), expect.objectContaining({ status: "Finished", end_month: "2025-08" })],
    }) },
  }), expect.any(Object));
});
