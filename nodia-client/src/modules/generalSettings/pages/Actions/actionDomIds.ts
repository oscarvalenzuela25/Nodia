import type { ActionScope } from "./types";

export function actionTriggerId(scope: ActionScope, id: string) {
  return "actions-" + scope + "-row-" + id;
}

export function actionMenuId(scope: ActionScope) {
  return "actions-" + scope + "-commands";
}
