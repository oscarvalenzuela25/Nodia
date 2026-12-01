import NewspaperOutlinedIcon from "@mui/icons-material/NewspaperOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import { DEMO_DESTINATIONS } from "../routes/demoPolicy";
import type { DemoDestination } from "../routes/demoPolicy";
import { getModuleIcon } from "../store/generalSettings/moduleIcons";

export const demoNavigationGroups = (["products", "settings"] as const).map(group => ({
  id: group,
  labelKey: group === "products" ? "home:products" : "home:general_settings",
  destinations: DEMO_DESTINATIONS.filter(destination => destination.group === group),
}));

const iconKeys: Readonly<Record<string, string>> = {
  nodia_ai: "SmartToyOutlined",
  nodia_cv: "DescriptionOutlined",
  personal_finance: "AccountBalanceWalletOutlined",
  notifications: "NotificationsOutlined",
};

export const getDemoDestinationIcon = ({ key }: DemoDestination) => {
  if (key === "news") return <NewspaperOutlinedIcon />;
  if (key === "nodia_teacher") return <SchoolOutlinedIcon />;
  if (key === "rental_reservations") return <CalendarMonthOutlinedIcon />;
  return getModuleIcon(key, iconKeys[key]);
};
