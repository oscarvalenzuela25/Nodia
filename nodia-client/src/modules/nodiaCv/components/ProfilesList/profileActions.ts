export type ProfileAction = "edit" | "copy" | "delete" | "linkedin";

export const profileActionId = (listId: string, profileId: string, action: ProfileAction | "menu") => `${listId}-${action}-${profileId}`;

export function findProfileAction(list: HTMLDivElement | null, profileId: string, action: ProfileAction) {
  if (!list) return null;
  const document = list.ownerDocument;
  const trigger = document.getElementById(profileActionId(list.id, profileId, action))
    ?? document.getElementById(profileActionId(list.id, profileId, "menu"));
  return trigger instanceof HTMLButtonElement && list.contains(trigger) ? trigger : null;
}
