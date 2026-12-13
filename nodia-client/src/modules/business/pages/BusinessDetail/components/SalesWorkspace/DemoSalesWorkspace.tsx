import { canUseDemoMarketData, demoStorageErrorKey } from "../../../../../../demo/demoQuerySync";
import { DemoBusinessError } from "../../../../infrastructure/demoBusinessState";
import { demoCatalogErrorKey, getDemoProduct, getDemoProductByBarcode, getDemoProducts } from "../../../../infrastructure/demoBusinessCatalog";
import { DemoSaleContext, type DemoSalePort } from "../../../../infrastructure/demoSalePort";
import { getDemoSale, getDemoSaleReceipt, getDemoSales, mutateDemoSale } from "../../../../infrastructure/demoSales";
import type { SaleSection } from "../../../../infrastructure/salesTypes";
import SalesWorkspace from "./SalesWorkspace";

const demo: DemoSalePort = {
  isCurrent: canUseDemoMarketData,
  errorKey: error => error instanceof DemoBusinessError ? error.key : demoCatalogErrorKey(error) ?? demoStorageErrorKey(error),
  getProduct: getDemoProduct,
  getProductByBarcode: getDemoProductByBarcode,
  getProducts: getDemoProducts,
  getSale: getDemoSale,
  getSaleReceipt: getDemoSaleReceipt,
  getSales: getDemoSales,
  mutateSale: mutateDemoSale,
};

export default function DemoSalesWorkspace(props: { businessId: string; section: SaleSection; businessName?: string }) {
  return <DemoSaleContext value={demo}><SalesWorkspace key={props.businessId} {...props} /></DemoSaleContext>;
}
