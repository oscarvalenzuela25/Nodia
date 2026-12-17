import { DEMO_DESTINATIONS } from "../routes/demoPolicy";
import type { DemoDestination } from "../routes/demoPolicy";
import { getModuleIcon } from "../store/generalSettings/moduleIcons";

export const demoNavigationGroups = (["products", "settings"] as const).map(group => ({
  id: group,
  labelKey: group === "products" ? "home:products" : "home:general_settings",
  destinations: DEMO_DESTINATIONS.filter(destination => destination.group === group),
}));

export const getDemoDestinationIcon = ({ key }: DemoDestination) =>
  getModuleIcon(key);
