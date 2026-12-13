import { describe, expect, it } from "vitest";
import { canAddCatalogFilter, readCatalogFilters } from "../../storefront/catalog-filters";
import { catalogSelectionPath, storefrontPath, storefrontRoute } from "../../storefront/pages";

describe("public filter URLs", () => {
  it("normalizes repeated options in the collection within the current URL scope", () => {
    const url = new URL("https://naranjo.test/colecciones/para-la-once?f.presentacion=volumen-1000&f.marca=valle-seco&f.marca=campo-claro&f.marca=valle-seco");
    const route = storefrontRoute(url);
    expect(route?.page).toBe("collection");
    expect(route && storefrontPath(route)).toBe("/colecciones/para-la-once?f.marca=campo-claro&f.marca=valle-seco&f.presentacion=volumen-1000");
  });

  it("retains safe criteria from an invalid link and clears to the same base URL", () => {
    const params = new URLSearchParams("f.marca=campo-claro&f.%2Fescape=valle-seco&f.presentacion=volumen-1000");
    expect(readCatalogFilters(params)).toEqual({
      invalid: true, values: [["marca", "campo-claro"], ["presentacion", "volumen-1000"]],
    });
    expect(catalogSelectionPath("/categorias/bebidas", [])).toBe("/categorias/bebidas");
    const route = storefrontRoute(new URL("https://naranjo.test/productos?page=2&f.marca=campo-claro"));
    expect(route).toMatchObject({ page: "products", number: 1, filters: { invalid: true } });
  });

  it("bounds the number of entries sent to Server", () => {
    const params = new URLSearchParams();
    for (let i = 0; i < 13; i++) params.append("f.marca", "marca-" + i);
    const parsed = readCatalogFilters(params);
    expect(parsed?.invalid).toBe(true);
    expect(parsed?.values).toHaveLength(12);
    expect(canAddCatalogFilter(parsed?.values ?? [], "marca")).toBe(false);
  });
});
