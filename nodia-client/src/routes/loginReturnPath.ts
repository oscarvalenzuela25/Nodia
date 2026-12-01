import { TEACHER_NEW_ROUTE, NODIA_TEACHER_ROUTE } from "../modules/teacher/constants/routes";
import { BUSINESS_ROUTE } from "../modules/business/constants/routes";
import { businessReturnPath, isBusinessReturnPath } from "./businessReturnPath";
import { DEMO_DESTINATIONS } from "./demoPolicy";

export function demoLoginState(destination: string, pathname: string): { demoReturnPath: string } {
  if (destination === BUSINESS_ROUTE && isBusinessReturnPath(pathname)) {
    return { demoReturnPath: pathname };
  }
  if (destination === NODIA_TEACHER_ROUTE && pathname.replace(/\/+$/u, "").toLowerCase() === TEACHER_NEW_ROUTE) {
    return { demoReturnPath: TEACHER_NEW_ROUTE };
  }
  return { demoReturnPath: destination };
}

export function loginReturnPath(state: unknown): string | undefined {
  const business = businessReturnPath(state);
  if (business) return business;
  if (typeof state !== "object" || state === null || !("demoReturnPath" in state)) return;

  const { demoReturnPath } = state;
  if (demoReturnPath === TEACHER_NEW_ROUTE || isBusinessReturnPath(demoReturnPath)) return demoReturnPath;
  return DEMO_DESTINATIONS.find(({ path }) => path === demoReturnPath)?.path;
}
