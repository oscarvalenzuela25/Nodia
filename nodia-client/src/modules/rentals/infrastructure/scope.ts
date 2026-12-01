import { createContext } from "react";
import type { getDemoRentalList, getDemoRentalRead, getDemoRentalRecord } from "./demoRentalReads";
import type { previewDemoCancellation, writeDemoRental } from "./demoRentalWrites";
// Session and property access are distinct: an unresolved write can remain reviewable
// after access is revoked, while all new commands and dependent reads are disabled.
export const RentalAccessContext = createContext(true);
type DemoRentalScope = {
  loginState: { demoReturnPath: string };
  repository: {
    list: typeof getDemoRentalList;
    record: typeof getDemoRentalRecord;
    read: typeof getDemoRentalRead;
    preview: typeof previewDemoCancellation;
    write: typeof writeDemoRental;
  };
};

export const RentalDemoContext = createContext<DemoRentalScope | null>(null);
