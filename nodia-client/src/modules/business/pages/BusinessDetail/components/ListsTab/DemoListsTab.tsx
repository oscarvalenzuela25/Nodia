import useAuthStore from "../../../../../../store/authStore";
import { demoShoppingListTransport } from "../../../../infrastructure/demoShoppingLists";
import ListsTab from "./ListsTab";

export default function DemoListsTab({ businessId }: { businessId: string }) {
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  return <ListsTab key={businessId} businessId={businessId} sessionVersion={sessionVersion} demo={demoShoppingListTransport} />;
}
