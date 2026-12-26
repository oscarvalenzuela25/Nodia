import useAuth from "../../../../../hooks/useAuth";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { sileo } from "sileo";
import i18n from "../../../../../translate";
import { getHttpErrorMessage } from "../../../../../config/httpFeedback";
import { authorizationKeys } from "../../../../../services/authorizationService";
import { createUser, getUsers, updateUser } from "./services";
import type {
  CreateUserPayload,
  GetUsersParams,
  UpdateUserPayload,
} from "../types";

export const userKeys = {
  all: ["users"] as const,
  lists: () => [...userKeys.all, "list"] as const,
  list: (params?: GetUsersParams) => [...userKeys.lists(), params] as const,
};

export const useUsers = (
  params?: GetUsersParams,
  options?: { enabled?: boolean }
) => {
  const { isSessionActive } = useAuth();
  return useQuery({
    queryKey: userKeys.list(params),
    queryFn: () => getUsers(params),
    placeholderData: keepPreviousData,
    enabled: isSessionActive && (options?.enabled ?? true),
  });
};

export const useCreateUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateUserPayload) => createUser(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: userKeys.all });
      sileo.success({
        title: i18n.t("users:notifications.success_title"),
        description: i18n.t("users:notifications.created_success"),
      });
    },
    onError: (error) => {
      sileo.error({
        title: i18n.t("users:notifications.error_title"),
        description: getHttpErrorMessage(error),
      });
    },
  });
};

export const useUpdateUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: UpdateUserPayload;
    }) => updateUser(userId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: userKeys.all }),
        queryClient.invalidateQueries({ queryKey: authorizationKeys.context() }),
      ]);
      sileo.success({
        title: i18n.t("users:notifications.success_title"),
        description: i18n.t("users:notifications.updated_success"),
      });
    },
    onError: (error) => {
      sileo.error({
        title: i18n.t("users:notifications.error_title"),
        description: getHttpErrorMessage(error),
      });
    },
  });
};
