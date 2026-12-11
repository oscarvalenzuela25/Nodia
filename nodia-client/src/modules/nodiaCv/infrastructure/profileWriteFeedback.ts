import { isAxiosError } from "axios";
import type { FieldPath } from "react-hook-form";
import { getServerErrorCode } from "../../../config/axiosInstance";
import { getHttpErrorMessage } from "../../../config/httpFeedback";
import { offlineRequestCode } from "../../../pwa/connectionMonitor";
import type { ProfileForm } from "./profileSchema";

export type ProfileWriteFailure = {
  message: string;
  mayHaveCommitted?: boolean;
  conflict?: boolean;
  invalidDateField?: FieldPath<ProfileForm>;
};

export function profileWriteMayHaveCommitted(error: unknown): boolean {
  if (isAxiosError(error) && error.code === offlineRequestCode) return false;
  return !isAxiosError(error) || !error.response || error.response.status >= 500 || error.response.status === 408;
}

export function describeHttpProfileFailure(error: unknown): ProfileWriteFailure {
  const failure: ProfileWriteFailure = {
    message: getHttpErrorMessage(error),
    mayHaveCommitted: profileWriteMayHaveCommitted(error),
  };
  if (isAxiosError<{ message?: unknown; field?: unknown }>(error)) {
    failure.conflict = error.response?.status === 409;
    const result = error.response?.data;
    const code = getServerErrorCode(error) ?? result?.message;
    const field = result?.field;
    if (code === "nodiaCv:invalid_profile_dates" && typeof field === "string"
      && /^(?:translations\.(?:es|en)\.)?(?:(?:experiences|projects)\.(?:[0-9]|1[0-9]|2[0-4])\.end_month|education\.(?:[0-9]|1[0-9]|2[0-4])\.end_year)$/.test(field)) {
      failure.invalidDateField = field as FieldPath<ProfileForm>;
    }
  }
  return failure;
}
