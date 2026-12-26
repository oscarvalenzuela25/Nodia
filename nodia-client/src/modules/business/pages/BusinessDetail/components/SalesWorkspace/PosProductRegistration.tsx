import ProductModal, { type ProductFormData } from "../ProductsTab/components/ProductModal";
import type { ProductSaveTarget } from "../ProductsTab/components/ProductModal/hooks/useDeferredProductSave";
import { useCreateProduct, useUpdateProduct } from "../../../../infrastructure/useServices";
import { usePagedProviderOptions } from "../../../../infrastructure/usePagedOptions";
import { useDemoSalePort } from "../../../../infrastructure/demoSalePort";
import type { ProductEntity } from "../../../../infrastructure/types";
import type { DemoProductImageChange } from "../../../../infrastructure/demoProductImage";

type Props = { businessId: string; barcode: string; onClose: () => void; onRegistered: (product: ProductEntity) => void | Promise<void> };

/** Product registration reuses field/image recovery; it never writes a sale. */
export default function PosProductRegistration({ businessId, barcode, onClose, onRegistered }: Props) {
  const demo = useDemoSalePort();
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const providers = usePagedProviderOptions(businessId, !demo);
  const save = async (data: ProductFormData, target?: ProductSaveTarget, demoPhoto?: DemoProductImageChange): Promise<ProductEntity> => {
    const { expected_version, ...fields } = data;
    delete fields.sale_price_edited;
    if (target) return update.mutateAsync({ id: target.id, payload: { ...fields, expected_version: target.version ?? expected_version },
      ...(demoPhoto && { demoPhoto }) });
    return create.mutateAsync({ ...fields, business_id: businessId, ...(demoPhoto && { demoPhoto }) });
  };
  return <ProductModal open businessId={businessId} initialBarcode={barcode} keepFieldHelpInDialog onClose={onClose} onSubmit={save} onSaved={onRegistered}
    providers={demo ? [] : providers.providers} isSubmitting={create.isPending || update.isPending}
    providerSearch={demo ? undefined : { onSearchChange: providers.setSearch, hasMore: providers.hasNextPage, loadingOptions: providers.isFetching,
      onLoadMore: () => { if (!providers.isFetching) void providers.fetchNextPage(); } }} />;
}
