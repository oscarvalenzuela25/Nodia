import { matchRoutes } from "react-router";
import { expect, it } from "vitest";
import { routes } from "../../routes";

const destinations = [
  ["/", "workspace-home", {}],
  ["/diagrams/diagram-1", "workspace-diagram", { id: "diagram-1" }],
  ["/diagrams/file/factura%20diciembre.json", "workspace-file", { filename: "factura diciembre.json" }],
  ["/templates/template-1", "workspace-template", { id: "template-1" }],
  ["/maintenance", "maintenance", {}],
  ["/404", "not-found", {}],
  ["/ruta-inexistente", "unmatched", { "*": "ruta-inexistente" }],
] as const;

it.each(destinations)("resolves %s through its registered destination", (path, routeId, params) => {
  const entry = matchRoutes(routes, path)?.at(-1);

  expect(entry?.route.id).toBe(routeId);
  expect(entry?.params).toEqual(params);
});
