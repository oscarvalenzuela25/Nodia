import { describe, expect, it } from 'vitest';
import {
  type CatalogTransferFormat, catalogTransferHeader, catalogTransferLimits, parseCatalogTransfer,
  serializeCatalogTransferRow,
} from './transfer-format.js';

const nodiaHeader = 'listing_key,variant_key,slug,title,operation,currency,sku_code';
const mediaId = 'nodia-media:a9aba2c0-d6b4-4ceb-9158-867801dce5d1';

async function* chunks(body: Uint8Array, size = 17): AsyncGenerator<Uint8Array> {
  for (let start = 0; start < body.length; start += size) yield body.subarray(start, start + size);
}

function parse(text: string, format: CatalogTransferFormat = 'nodia_catalog_v1', size?: number) {
  return parseCatalogTransfer(chunks(Buffer.from(text), size), format, 'CLP');
}

function shopifyRows(fields: string[], ...rows: string[][]): string {
  return [fields, ...rows].map(cells => {
    if (cells.length !== fields.length) throw new Error('Invalid test fixture column count');
    return cells.map(text => /[,"\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text).join(',');
  }).join('\r\n');
}

describe('Ecommerce catalog transfer', () => {
  it('round-trips Nodia text, formula-like values, options and authorized media reference IDs', async () => {
    const listing = {
      key: 'external:cojin', slug: 'cojin', currency: 'CLP', title: '=1+1, cojín',
      summary: "'Hecho a mano", descriptionMarkdown: 'Primera línea\nDijo "Volver"',
      mediaRefs: [mediaId], listingVersion: '9007199254740993',
    };
    const variant = {
      key: 'cojin-oliva', skuCode: '-OLIVA', options: [{ name: 'Color', value: 'Oliva' }],
      productId: '9007199254740993', active: false, weightGrams: 500, lengthMm: 2, widthMm: 3, heightMm: 4,
    };
    const serialized = serializeCatalogTransferRow(listing, variant);
    expect(serialized).toContain('"\'=1+1, cojín"');
    expect(serialized).toContain("'-OLIVA");
    expect(serialized).toContain("''Hecho a mano");

    const parsed = await parse('\uFEFF' + catalogTransferHeader + '\r\n' + serialized, 'nodia_catalog_v1', 1);
    expect(parsed).toEqual({
      warnings: [],
      groups: [{ ...listing, lines: [2], variants: [{ ...variant, line: 2 }], issues: [], warnings: [] }],
    });
  });

  it('preserves literal apostrophes in a manual CSV and tracks physical lines through quoted cells', async () => {
    const parsed = await parse(nodiaHeader + ',description_markdown\r\n\r\n'
      + "uno,uno,uno,'=1+1,link,CLP,AB,\"Uno\r\nDos\"\r\n"
      + 'dos,dos,dos,Harina,link,CLP,CD,');
    expect(parsed.groups).toMatchObject([
      { key: 'uno', title: "'=1+1", descriptionMarkdown: 'Uno\nDos', lines: [3], issues: [] },
      { key: 'dos', title: 'Harina', lines: [5], issues: [] },
    ]);
  });

  it('keeps valid groups reviewable when a different group has conflicting metadata and variants', async () => {
    const parsed = await parse([
      nodiaHeader,
      'ok,one,taza,Taza,link,CLP,TAZA',
      'conflict,one,funda,Funda,link,CLP,FUNDA',
      'conflict,one,funda,Cambia,link,USD,FUNDA',
      'missing,one,aceite,Aceite,link,CLP,',
    ].join('\n'));
    expect(parsed.groups[0].issues).toEqual([]);
    expect(parsed.groups[1].issues).toEqual(expect.arrayContaining([
      { code: 'INCONSISTENT_GROUP_FIELD', field: 'title', line: 4 },
      { code: 'INCONSISTENT_GROUP_FIELD', field: 'currency', line: 4 },
      { code: 'DUPLICATE_VARIANT_KEY', field: 'variant_key', line: 4 },
      { code: 'DUPLICATE_OPTION_COMBINATION', field: 'options', line: 4 },
      { code: 'DUPLICATE_SKU', field: 'sku_code', line: 4 },
    ]));
    expect(parsed.groups[2].issues).toContainEqual({ code: 'SKU_REQUIRED', field: 'sku_code', line: 5 });
  });

  it('reads current Shopify headers, groups image rows and reports commercial incompatibilities', async () => {
    const text = shopifyRows(
      ['URL handle', 'Title', 'Description', 'SKU', 'Option1 name', 'Option1 value', 'Price', 'Cost per item',
        'Barcode', 'Inventory quantity', 'Product image URL', 'Location', 'Charge tax', 'Price / Canada'],
      ['funda', 'Funda de cojín', '<p>Algodón &amp; lino</p><script>descartar</script><ul><li>Oliva</li></ul>',
        'FUN-OL', 'Color', 'Oliva', '0.00', '10.1250', '00001234', '0', 'http://images.example.invalid/a.jpg',
        '', 'TRUE', '42'],
      ['funda', '', '', 'FUN-ARENA', 'Color', 'Arena', 'incompatible', '', '', '',
        '', 'Bodega norte', 'TRUE', '42'],
      ['funda', '', '', '', '', '', '', '', '', '', 'https://images.example.invalid/b.jpg', '', '', ''],
    );
    const result = await parse(text, 'shopify_products_v1', 6);
    expect(result.warnings.map(({ code }) => code)).toEqual([
      'SHOPIFY_COMMERCIAL_FIELDS_REVIEW', 'SHOPIFY_CURRENCY_UNSPECIFIED', 'SHOPIFY_MARKETS_IGNORED',
      'SHOPIFY_LOCATION_QUANTITIES_IGNORED', 'SHOPIFY_TAXES_IGNORED',
    ]);
    const [group] = result.groups;
    expect(group).toMatchObject({
      key: 'funda', slug: 'funda', title: 'Funda de cojín', currency: 'CLP', lines: [2, 3, 4], issues: [],
      mediaRefs: ['http://images.example.invalid/a.jpg', 'https://images.example.invalid/b.jpg'],
      variants: [
        {
          skuCode: 'FUN-OL', options: [{ name: 'Color', value: 'Oliva' }],
          commercial: { price: '0.00', cost: '10.1250', barcode: '00001234', stock: '0' },
        },
        { skuCode: 'FUN-ARENA', options: [{ name: 'Color', value: 'Arena' }] },
      ],
    });
    expect(group.descriptionMarkdown).toBe('Algodón & lino\n\nOliva');
    expect(group.warnings).toEqual(expect.arrayContaining([
      { code: 'INVALID_COMMERCIAL_FIELD', field: 'price', line: 3 },
      { code: 'EMPTY_COMMERCIAL_FIELD', field: 'stock', line: 3 },
      { code: 'MEDIA_REFERENCES_ONLY', field: 'media_refs', line: 4 },
    ]));
  });

  it('derives Shopify variant keys from the handle and option values across supported header formats', async () => {
    const legacy = await parse(shopifyRows(
      ['Handle', 'Title', 'Body (HTML)', 'Variant SKU', 'Option1 Name', 'Option1 Value', 'Option2 Name', 'Option2 Value'],
      ['taza', 'Taza', '', 'MISMO', 'Color', 'Oliva', 'Tamaño', 'Grande'],
      ['jarra', 'Jarra', '', 'MISMO', 'Color', 'Oliva', 'Tamaño', 'Grande'],
      ['plato', 'Plato', '', 'PLATO', 'Title', 'Default Title', '', ''],
    ), 'shopify_products_v1');
    const current = await parse(shopifyRows(
      ['URL handle', 'Title', 'SKU', 'Option1 name', 'Option1 value', 'Option2 name', 'Option2 value', 'Variant ID'],
      ['taza', 'Taza', 'OTRO', 'Tamaño', 'Grande', 'COLOR', 'Oliva', ''],
      ['tazon', 'Tazón', 'TAZON', 'Default Title', 'Default Title', '', '', '001234'],
    ), 'shopify_products_v1');
    expect(legacy.groups[0].variants[0].key).toBe(current.groups[0].variants[0].key);
    expect(legacy.groups[0].variants[0].key).not.toBe(legacy.groups[1].variants[0].key);
    expect(legacy.groups[2].variants[0].options).toEqual([]);
    expect(current.groups[1].variants[0]).toMatchObject({ key: 'id:001234', options: [] });
  });

  it('rejects ambiguous headers, malformed quoting and non-UTF8 input without returning a partial review', async () => {
    const expectations = [
      parse(nodiaHeader + ',SKU_CODE\n'),
      parse(nodiaHeader + '\nuno,uno,uno,"Invalid"x,link,CLP,S'),
      parse(nodiaHeader + '\nuno,uno,uno,"Truncated,link,CLP,S'),
      parseCatalogTransfer(chunks(Buffer.concat([Buffer.from(nodiaHeader + '\n'), Buffer.of(0xc3, 0x28)])), 'nodia_catalog_v1', 'CLP'),
    ];
    for (const attempt of expectations) {
      await expect(attempt).rejects.toMatchObject({ status: 400, response: { code: 'INVALID_IMPORT_FILE' } });
    }
  });

  it('bounds both the total row count and each field while reading', async () => {
    const repeated = 'one,one,one,Taza,link,CLP,TAZA\n';
    await expect(parse(nodiaHeader + '\n' + repeated.repeat(catalogTransferLimits.maxRows + 1), 'nodia_catalog_v1', 32768))
      .rejects.toMatchObject({ status: 413, response: { code: 'IMPORT_FILE_TOO_LARGE' } });
    await expect(parse(nodiaHeader + '\n' + 'x'.repeat(64 * 1024 + 1), 'nodia_catalog_v1', 32768))
      .rejects.toMatchObject({ status: 413, response: { code: 'IMPORT_FILE_TOO_LARGE' } });
  });
});
