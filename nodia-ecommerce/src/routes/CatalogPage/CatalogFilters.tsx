import Button from "@mui/material/Button";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { CatalogFacet } from "../../storefront/catalog-contract";
import { canAddCatalogFilter, normalizeCatalogFilters, type CatalogFilter } from "../../storefront/catalog-filters";
import { catalogSelectionPath } from "../../storefront/pages";
import { CatalogLink, FilterActions, FilterDialog, FilterGroup, FiltersBar, SelectedFilter } from "./styles";

type Props = {
  facets: CatalogFacet[];
  selection: readonly CatalogFilter[];
  path: string;
  total?: number;
};

function includes(selection: readonly CatalogFilter[], key: string, value: string) {
  return selection.some(filter => filter[0] === key && filter[1] === value);
}

function without(selection: readonly CatalogFilter[], key: string, value: string) {
  return selection.filter(filter => filter[0] !== key || filter[1] !== value);
}

export function CatalogFilters({ facets, selection, path, total }: Props) {
  const { t } = useTranslation("ecommerce");
  const heading = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<readonly CatalogFilter[]>(selection);
  const changing = JSON.stringify(normalizeCatalogFilters(draft)) !== JSON.stringify(selection);

  function toggle(key: string, value: string) {
    setDraft(current => includes(current, key, value)
      ? without(current, key, value)
      : canAddCatalogFilter(current, key) ? [...current, [key, value]] : current);
  }

  return (
    <div>
      <FiltersBar>
        {facets.length > 0 && (
          <Button variant="outlined" onClick={() => { setDraft(selection); dialog.current?.showModal(); }}>
            {t("filters.title")}
          </Button>
        )}
        {total !== undefined && <span role="status">{t("filters.results", { count: total })}</span>}
      </FiltersBar>
      {selection.length > 0 && (
        <FiltersBar aria-label={t("filters.applied")} as="nav">
          {selection.map(([key, value]) => {
            const facet = facets.find(item => item.key === key);
            const label = facet?.options.find(option => option.value === value)?.label ?? value;
            return (
              <SelectedFilter key={key + ":" + value} href={catalogSelectionPath(path, without(selection, key, value))}
                aria-label={t("filters.remove", { field: facet?.label ?? key, value: label })}>
                {facet?.label ?? key} · {label} <span aria-hidden="true">×</span>
              </SelectedFilter>
            );
          })}
          <CatalogLink href={path}>{t("filters.clear")}</CatalogLink>
        </FiltersBar>
      )}
      {facets.length > 0 && (
        <FilterDialog ref={dialog} aria-labelledby={heading}>
          <form onSubmit={event => {
            event.preventDefault();
            window.location.assign(catalogSelectionPath(path, draft));
          }}>
            <h1 id={heading}>{t("filters.title")}</h1>
            <p>{t(changing ? "filters.refreshCounts" : "filters.counts")}</p>
            {facets.map(facet => (
              <FilterGroup key={facet.key}>
                <legend>{facet.label}</legend>
                {facet.options.map(({ value, label, count }) => {
                  const checked = includes(draft, facet.key, value);
                  return (
                    <label key={value}>
                      <input type="checkbox" checked={checked}
                        disabled={!checked && ((!changing && count === 0) || !canAddCatalogFilter(draft, facet.key))}
                        onChange={() => toggle(facet.key, value)} />
                      <span>{label}</span>
                      {!changing && <span className="count">{count}</span>}
                    </label>
                  );
                })}
              </FilterGroup>
            ))}
            <FilterActions>
              <Button type="button" onClick={() => dialog.current?.close()} autoFocus>{t("filters.cancel")}</Button>
              <Button type="submit" variant="contained" disableElevation>{t("filters.apply")}</Button>
            </FilterActions>
          </form>
        </FilterDialog>
      )}
    </div>
  );
}
