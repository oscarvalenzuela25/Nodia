import type { CollectionDetail, CollectionForm } from "./organizationSchemas";

export function collectionFormData(collection?: CollectionDetail): CollectionForm {
  if (!collection) return { title: "", slug: "", description: "", members: [] };
  return {
    title: collection.title,
    slug: collection.slug,
    description: collection.description ?? "",
    members: [...collection.members].sort((left, right) => left.position - right.position)
      .map(({ listingId, title, eligible }) => ({ listingId, title, eligible })),
  };
}

export function mergeCollectionDraft(previous: CollectionDetail, local: CollectionForm, next: CollectionDetail): CollectionForm {
  const baseline = collectionFormData(previous);
  const latest = collectionFormData(next);
  const membersChanged = baseline.members.length !== local.members.length ||
    baseline.members.some((member, index) => member.listingId !== local.members[index].listingId);
  const membersById = new Map(latest.members.map(member => [member.listingId, member]));
  return {
    title: local.title !== baseline.title ? local.title : latest.title,
    slug: local.slug !== baseline.slug ? local.slug : latest.slug,
    description: local.description !== baseline.description ? local.description : latest.description,
    members: membersChanged ? local.members.map(member => membersById.get(member.listingId) ?? member) : latest.members,
  };
}
