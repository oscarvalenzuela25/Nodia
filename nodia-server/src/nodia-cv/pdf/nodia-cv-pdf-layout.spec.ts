import { expect, it } from 'vitest';
import type { CvEvidenceFact } from '../engine/index.js';
import {
  CV_PDF_TEMPLATES,
  type CvPdfBlock,
  type CvPdfDocument,
  type CvPdfTemplate,
} from './nodia-cv-pdf-contract.js';
import { renderCvPdfBytes } from './nodia-cv-pdf-layout.js';
import { verifyCvPdf } from './nodia-cv-pdf-read.js';
import { composeCvPdfDocument } from './nodia-cv-pdf-source.js';

const title: CvPdfBlock = { kind: 'title', text: 'Camila Ejemplo QA' };
const section = (text: string): CvPdfBlock => ({
  kind: 'section', text, keepWithNext: true,
});

function entry(name: string, lines: number, continuation = ''): CvPdfBlock[] {
  return [
    { kind: 'group', text: name, startsEntry: true, keepWithNext: true },
    ...Array.from({ length: lines }, (_, index): CvPdfBlock => ({
      kind: 'body',
      text: `${name} · Resultado ${index + 1}${continuation}`,
    })),
  ];
}

const experience = [
  section('Experiencia profesional'),
  ...entry('Equipo Norte', 10),
  ...entry('Equipo Sur', 10),
  ...entry('Equipo Oeste', 10),
];

function groupFacts(
  groupId: string,
  section: 'experience' | 'project',
  name: string,
  count: number,
): CvEvidenceFact[] {
  const [header, ...outcomes] = entry(name, count);
  return [
    { id: groupId, groupId, section, field: section === 'project' ? 'name' : 'company', text: header.text },
    ...outcomes.map(({ text }, index) => ({
      id: `${groupId}-${index}`,
      groupId,
      section,
      field: section === 'project' ? 'contributions' : 'highlights',
      text,
    })),
  ];
}

async function render(blocks: CvPdfBlock[], template: CvPdfTemplate) {
  const document: CvPdfDocument = { language: 'es', missing_contact: true, blocks };
  const { bytes, layout } = await renderCvPdfBytes(document, template);
  const verified = await verifyCvPdf(bytes, document, layout);
  // verifyCvPdf checks the text and placement on each actual page against this plan.
  expect(verified.page_count).toBe(layout.pages.length);
  expect(layout.pages.every(page => page.length > 0)).toBe(true);
  expect(verified.extracted_text).toBe(blocks.map(block => block.text).join('\n'));
  return layout.pages.map(page => page.map(line => line.text).join('\n'));
}

it.each(CV_PDF_TEMPLATES)('starts short projects on a fresh page in %s', async (template) => {
  const document = composeCvPdfDocument({
    language: 'es',
    profile: { full_name: title.text, contact: {} },
    facts: [
      ...groupFacts('north', 'experience', 'Equipo Norte', 10),
      ...groupFacts('south', 'experience', 'Equipo Sur', 10),
      ...groupFacts('west', 'experience', 'Equipo Oeste', 10),
      ...groupFacts('portal', 'project', 'Portal de prueba', 10),
      ...groupFacts('files', 'project', 'Archivo de prueba', 10),
    ],
    evidence: [],
  }, template);
  const pages = await render(document.blocks, template);
  expect(pages).toHaveLength(2);
  expect(pages[0]).toContain('Equipo Oeste · Resultado 10');
  expect(pages[0]).not.toMatch(/proyectos/i);
  expect(pages[1]).toMatch(/^proyectos\nportal de prueba/i);
  expect(pages[1]).toContain('Archivo de prueba · Resultado 10');
});

it('breaks an oversized section between complete entries', async () => {
  const pages = await render([
    title,
    ...experience,
    section('Proyectos'),
    ...entry('Portal de prueba', 32),
    ...entry('Archivo de prueba', 32),
  ], 'professional');
  expect(pages).toHaveLength(3);
  expect(pages[0]).not.toContain('Proyectos');
  expect(pages[1].startsWith('Proyectos\nPortal de prueba')).toBe(true);
  expect(pages[1]).toContain('Portal de prueba · Resultado 32');
  expect(pages[1]).not.toContain('Archivo de prueba');
  expect(pages[2].startsWith('Archivo de prueba\n')).toBe(true);
  expect(pages[2]).toContain('Archivo de prueba · Resultado 32');
});

it('retains the existing PDF capacity when whole entries would need too many pages', async () => {
  const continuation = ' con revisión de accesibilidad, mantenimiento y pruebas para la entrega documentada del producto piloto.';
  const sections = Array.from({ length: 5 }, (_, index) => [
    section(`Sección de prueba ${index + 1}`),
    ...entry(`Práctica ${index + 1}`, 15, continuation),
  ]);
  const pages = await render([title, ...sections.flat()], 'professional');
  expect(pages.length).toBeLessThanOrEqual(4);
  for (const [index] of sections.entries()) {
    expect(pages.some(page => page.includes(`Sección de prueba ${index + 1}\nPráctica ${index + 1}\n`))).toBe(true);
  }
});
