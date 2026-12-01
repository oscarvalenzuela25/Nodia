import type { z } from "zod";
import type * as schemas from "./infrastructure/schemas";
type AuthorFields = "created_by" | "updated_by";
type OptionalFields<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
type PropertyRecord = z.infer<typeof schemas.propertySchema>;
export type RentalProperty = OptionalFields<Omit<PropertyRecord, "membership">, AuthorFields | "owner_id"> & {
  membership: OptionalFields<PropertyRecord["membership"], "type">;
};
export type RentalCollaborator = z.infer<typeof schemas.collaboratorSchema>;
type PolicyRecord = z.infer<typeof schemas.policySchema>;
export type RentalPolicy = OptionalFields<Omit<PolicyRecord, "rules">, AuthorFields> & {
  rules: OptionalFields<PolicyRecord["rules"][number], AuthorFields>[];
};
export type RentalReservation = OptionalFields<z.infer<typeof schemas.reservationSchema>, AuthorFields>;
export type RentalPayment = OptionalFields<z.infer<typeof schemas.paymentSchema>, AuthorFields>;
export type RentalExpense = OptionalFields<z.infer<typeof schemas.expenseSchema>, AuthorFields>;
export type RentalBlock = OptionalFields<z.infer<typeof schemas.blockSchema>, AuthorFields>;
export type RentalTurnover = OptionalFields<z.infer<typeof schemas.turnoverSchema>, AuthorFields>;
export type RentalAudit = z.infer<typeof schemas.auditSchema>;
export type RentalCandidate = z.infer<typeof schemas.candidateSchema>;
export type RentalTurnoverDetail = OptionalFields<z.infer<typeof schemas.turnoverDetailSchema>, AuthorFields>;
export type RentalCalendar = z.infer<typeof schemas.calendarSchema>;
export type RentalAvailability = z.infer<typeof schemas.availabilitySchema>;
export type RentalOverview = z.infer<typeof schemas.overviewSchema>;
export type RentalRecovery = z.infer<typeof schemas.recoverySchema>;
export type RentalCancellationPreview = z.infer<
  typeof schemas.cancellationPreviewSchema
>;
export type RentalAck = z.infer<typeof schemas.ackSchema>;
export type RentalOperation = RentalAck["operation"];
export type RentalListResource = keyof typeof schemas.rentalRecordSchemas;
export type RentalRecordMap = {
  properties: RentalProperty;
  collaborators: RentalCollaborator;
  "cancellation-policies": RentalPolicy;
  reservations: RentalReservation;
  payments: RentalPayment;
  expenses: RentalExpense;
  blocks: RentalBlock;
  turnovers: RentalTurnover;
  "audit-events": RentalAudit;
  "collaborator-candidates": RentalCandidate;
};
export type RentalDetailMap = Omit<RentalRecordMap, "turnovers"> & {
  turnovers: RentalTurnoverDetail;
};
export type RentalPageMeta = z.infer<typeof schemas.pageMetaSchema>;
export type RentalPage<T> = { data: T[]; meta: RentalPageMeta };
export type {
  RentalCommand,
  RentalPayloadMap,
  RentalQuery,
  RentalPreviewInput,
} from "./contracts";
