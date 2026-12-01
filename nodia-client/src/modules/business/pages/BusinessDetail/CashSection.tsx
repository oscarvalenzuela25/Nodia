import { useState } from "react";
import useAuthStore from "../../../../store/authStore";
import type { CashScope } from "../../infrastructure/cashTypes";
import CashTab from "./components/CashTab";
import InvoiceEditor from "./components/InvoicesTab/components/InvoiceModal/InvoiceEditor";

export default function CashSection(scope: CashScope) {
  const [invoiceId, setInvoiceId] = useState<string>();
  return (
    <>
      <CashTab businessId={scope.businessId} onEditInvoice={setInvoiceId} demo={scope.local} />
      {invoiceId && (
        <InvoiceEditor
          key={invoiceId}
          scope={scope}
          invoiceId={invoiceId}
          onClose={() => setInvoiceId(undefined)}
        />
      )}
    </>
  );
}

export function DemoCashSection({ businessId }: { businessId: string }) {
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  return <CashSection businessId={businessId} actorId="" sessionVersion={sessionVersion} local />;
}
