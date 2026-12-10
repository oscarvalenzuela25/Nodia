import { describe, expect, it } from "vitest";
import { changedDraftFields, rebaseSections } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/draftChanges";
import { draftSections } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/schemas";
import type { DraftSections } from "../../../../../../../modules/business/pages/BusinessDetail/components/EcommerceTab/types";

const initial: DraftSections = {
  home: { title: "Almacen Naranjo", text: "Bienvenida" },
  products: { title: "", text: "" },
  about: { enabled: true, title: "Nosotros", text: "Una historia local" },
  contact: { enabled: false, title: "", text: "", email: "", phone: "", address: "", hours: "" },
  faq: { enabled: false, title: "", items: [
    { id: "5d86157a-9edf-4a06-b64f-2c7421c87360", question: "Primera", answer: "" },
    { id: "991f80a5-3149-43cd-8043-c79060ba9c03", question: "Segunda", answer: "" },
  ] },
};

describe("Ecommerce draft", () => {
  it("rebases deliberate changes without reverting untouched fields or discarding disabled content", () => {
    const local: DraftSections = {
      ...initial,
      about: { ...initial.about, enabled: false },
      faq: { ...initial.faq, items: [...initial.faq.items].reverse() },
      home: { ...initial.home, title: "Nuevo titular" },
    };
    const current: DraftSections = {
      ...initial,
      about: { ...initial.about, text: "Historia actualizada" },
      home: { title: "Otra edición", text: "Bienvenida actualizada" },
    };
    const merged = rebaseSections(initial, local, current);
    expect(merged.home).toEqual({ title: "Nuevo titular", text: current.home.text });
    expect(merged.about).toEqual({ enabled: false, title: initial.about.title, text: current.about.text });
    expect(merged.faq.items).toEqual(local.faq.items);
    expect(changedDraftFields(initial, local, current)).toContainEqual({
      section: "home", field: "title", local: local.home.title, latest: current.home.title,
    });
  });

  it("allows incomplete drafts and validates required section visibility and contact formats", () => {
    expect(draftSections.parse(initial)).toEqual(initial);
    expect(draftSections.safeParse({ ...initial, home: { ...initial.home, enabled: false } }).success).toBe(false);
    const result = draftSections.safeParse({
      ...initial, contact: { ...initial.contact, email: "foo", phone: "+5" },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map(issue => issue.path)).toEqual([["contact", "email"], ["contact", "phone"]]);
    }
  });
});
