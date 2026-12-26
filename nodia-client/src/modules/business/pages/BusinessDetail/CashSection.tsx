import { useState } from "react";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import useAuthStore from "../../../../store/authStore";
import type { CashScope } from "../../infrastructure/cashTypes";
import CashTab from "./components/CashTab";
import InvoiceEditor from "./components/InvoicesTab/components/InvoiceModal/InvoiceEditor";

export default function CashSection({ editorial = false, ...scope }: CashScope & { editorial?: boolean }) {
  const [invoiceId, setInvoiceId] = useState<string>();
  return (
    <>
      <EditorialThemeProvider enabled={editorial}>
        <CashTab businessId={scope.businessId} onEditInvoice={setInvoiceId} invoiceEditorOpen={Boolean(invoiceId)} demo={scope.local} />
      </EditorialThemeProvider>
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

export function DemoCashSection({ businessId, editorial }: { businessId: string; editorial?: boolean }) {
  const sessionVersion = useAuthStore(state => state.sessionVersion);
  return <CashSection businessId={businessId} actorId="" sessionVersion={sessionVersion} editorial={editorial} local />;
}
