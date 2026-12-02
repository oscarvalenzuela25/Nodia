import { createContext } from "react";
import type {
  createDemoProduct, demoCatalogErrorKey, getDemoProduct, getDemoProductHistory, getDemoProductImage, getDemoProducts, updateDemoProduct,
} from "./demoBusinessCatalog";

export type BusinessDemoCatalog = {
  businessId: string;
  list: typeof getDemoProducts;
  read: typeof getDemoProduct;
  listHistory: typeof getDemoProductHistory;
  readImage: typeof getDemoProductImage;
  create: typeof createDemoProduct;
  update: typeof updateDemoProduct;
  errorKey: typeof demoCatalogErrorKey;
};

export const BusinessDemoCatalogContext = createContext<BusinessDemoCatalog | null>(null);
