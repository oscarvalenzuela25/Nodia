import type { ListingDetail, ListingForm, ListingVariant } from "./listingSchemas";

export function newListingVariant(): ListingVariant {
  return {
    productId: "", assignments: {}, isActive: true, weightGrams: "", length: "", width: "", height: "",
  };
}

export function listingFormValues(listing?: ListingDetail): ListingForm {
  return {
    slug: listing?.slug ?? "",
    title: listing?.title ?? "",
    summary: listing?.summary ?? "",
    descriptionMarkdown: listing?.descriptionMarkdown ?? "",
    seoTitle: listing?.seoTitle ?? "",
    seoDescription: listing?.seoDescription ?? "",
    options: listing?.options.map(option => ({
      ref: option.id, savedId: option.id, name: option.name,
      values: option.values.map(value => ({ ref: value.id, savedId: value.id, label: value.label })),
    })) ?? [],
    variants: listing?.variants.map(variant => ({
      savedId: variant.id,
      productId: variant.productId,
      assignments: Object.fromEntries(variant.values.map(value => [value.optionId, value.valueId])),
      isActive: variant.isActive,
      weightGrams: variant.weightGrams?.toString() ?? "",
      length: variant.dimensionsMm?.length.toString() ?? "",
      width: variant.dimensionsMm?.width.toString() ?? "",
      height: variant.dimensionsMm?.height.toString() ?? "",
    })) ?? [newListingVariant()],
  };
}

export function listingDraftPayload({ options, variants, summary, descriptionMarkdown, seoTitle, seoDescription, ...identity }: ListingForm) {
  return {
    ...identity,
    summary: summary || null,
    descriptionMarkdown: descriptionMarkdown || null,
    seoTitle: seoTitle || null,
    seoDescription: seoDescription || null,
    options: options.map(option => ({
      ...(option.savedId ? { id: option.savedId } : { optionRef: option.ref }),
      name: option.name,
      values: option.values.map(value => ({
        ...(value.savedId ? { id: value.savedId } : { valueRef: value.ref }),
        label: value.label,
      })),
    })),
    variants: variants.map(variant => ({
      ...(variant.savedId && { id: variant.savedId }),
      productId: variant.productId,
      isActive: variant.isActive,
      weightGrams: variant.weightGrams ? Number(variant.weightGrams) : null,
      dimensionsMm: variant.length ? {
        length: Number(variant.length), width: Number(variant.width), height: Number(variant.height),
      } : null,
      values: options.flatMap(option => {
        const value = option.values.find(candidate => candidate.ref === variant.assignments[option.ref]);
        if (!value) return [];
        return [{
          ...(option.savedId ? { optionId: option.savedId } : { optionRef: option.ref }),
          ...(value.savedId ? { valueId: value.savedId } : { valueRef: value.ref }),
        }];
      }),
    })),
  };
}
