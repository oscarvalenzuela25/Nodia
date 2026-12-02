import { useMemo, type PropsWithChildren } from "react";
import {
  createDemoProduct, demoCatalogErrorKey, getDemoProduct, getDemoProductHistory, getDemoProductImage, getDemoProducts, updateDemoProduct,
} from "./demoBusinessCatalog";
import { BusinessDemoCatalogContext } from "./demoBusinessCatalogContext";

export function BusinessDemoCatalogProvider({ businessId, children }: PropsWithChildren<{ businessId: string }>) {
  const catalog = useMemo(() => ({
    businessId,
    list: getDemoProducts,
    read: getDemoProduct,
    listHistory: getDemoProductHistory,
    readImage: getDemoProductImage,
    create: createDemoProduct,
    update: updateDemoProduct,
    errorKey: demoCatalogErrorKey,
  }), [businessId]);
  return <BusinessDemoCatalogContext value={catalog}>{children}</BusinessDemoCatalogContext>;
}
