import useAuth from "../hooks/useAuth";
import { isDemoPreviewEnabled } from "./demoPolicy";
import { lazyWithRetry } from "./lazyRoute";

const Home = lazyWithRetry(() => import("../modules/home/pages/Home"));
const DemoHome = lazyWithRetry(() => import("../modules/home/pages/Home/DemoHome"));

export default function HomeRoute() {
  const { isDemo } = useAuth();
  return isDemoPreviewEnabled(isDemo) ? <DemoHome /> : <Home />;
}
