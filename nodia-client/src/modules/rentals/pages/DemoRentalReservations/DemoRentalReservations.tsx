import { RentalDemoContext } from "../../infrastructure/scope";
import { getDemoRentalList, getDemoRentalRead, getDemoRentalRecord } from "../../infrastructure/demoRentalReads";
import { previewDemoCancellation, writeDemoRental } from "../../infrastructure/demoRentalWrites";
import RentalReservations from "../RentalReservations";

const repository = {
  list: getDemoRentalList, record: getDemoRentalRecord, read: getDemoRentalRead,
  preview: previewDemoCancellation, write: writeDemoRental,
};

export default function DemoRentalReservations({ loginState }: { loginState: { demoReturnPath: string } }) {
  return <RentalDemoContext.Provider value={{ loginState, repository }}><RentalReservations /></RentalDemoContext.Provider>;
}
