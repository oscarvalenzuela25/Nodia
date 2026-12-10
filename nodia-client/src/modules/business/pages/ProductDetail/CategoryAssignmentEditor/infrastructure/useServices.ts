import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CanceledError, isCancel } from "axios";
import { sileo } from "sileo";
import { notifyHttpError } from "../../../../../../config/httpFeedback";
import useAuthStore, { hasActiveSession } from "../../../../../../store/authStore";
import i18n from "../../../../../../translate";
import type { ProductDetailScope } from "../../infrastructure/useServices";
import {
  categoryAssignmentIssue,
  getCategoryAssignment,
  isCategoryAssignmentSession,
  putCategoryAssignment,
  readCategoryAssignmentReceipt,
  type CategoryAssignmentCommand,
} from "./services";

const assignmentKey = ({ actorId, sessionVersion, businessId, productId }: ProductDetailScope) =>
  ["ecommerce", actorId, sessionVersion, businessId, "category-assignment", productId] as const;

class ReceiptUnconfirmed extends Error {
  readonly reason: unknown;

  constructor(reason: unknown) {
    super("Category assignment receipt could not be verified");
    this.reason = reason;
  }
}

export function useCategoryAssignment(scope: ProductDetailScope, search: string) {
  const client = useQueryClient();
  const key = assignmentKey(scope);
  const canRead = useAuthStore(auth => hasActiveSession(auth) && isCategoryAssignmentSession(scope, auth));
  const query = useInfiniteQuery({
    queryKey: [...key, search] as const,
    queryFn: ({ queryKey: [, actorId, sessionVersion, businessId, , productId, term], pageParam, signal }) =>
      getCategoryAssignment({ actorId, sessionVersion, businessId, productId }, term, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: lastPage => lastPage.nextCursor ?? undefined,
    enabled: canRead,
    gcTime: 0,
    retry: false,
    networkMode: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [issue, setIssue] = useState<ReturnType<typeof categoryAssignmentIssue> | null>(null);
  const attempt = useRef<CategoryAssignmentCommand | null>(null);
  const pending = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const isCurrent = () => mounted.current && isCategoryAssignmentSession(scope);
  const mutation = useMutation({
    networkMode: "always",
    retry: false,
    gcTime: 0,
    mutationFn: async ({ command, recover }: { command: CategoryAssignmentCommand; recover: boolean }) => {
      if (!isCurrent()) throw new CanceledError("Category assignment scope changed");
      if (recover) {
        const receipt = await readCategoryAssignmentReceipt(scope, command).catch(error => {
          if (isCancel(error) || categoryAssignmentIssue(error) === "unavailable") throw error;
          throw new ReceiptUnconfirmed(error);
        });
        if (receipt) return receipt;
        if (!isCurrent()) throw new CanceledError("Category assignment scope changed");
      }
      return putCategoryAssignment(scope, command);
    },
    onSuccess: () => {
      if (!isCurrent()) return;
      attempt.current = null;
      setIssue(null);
      void client.invalidateQueries({ queryKey: key, refetchType: "none" });
      void client.invalidateQueries({
        queryKey: ["ecommerce", scope.actorId, scope.sessionVersion, scope.businessId, "categories"],
        refetchType: "none",
      });
      sileo.success({ title: i18n.t("product:category_assignment.saved") });
    },
    onError: (error) => {
      if (!isCurrent() || isCancel(error)) return;
      const kind = categoryAssignmentIssue(error);
      if (kind !== "unconfirmed") attempt.current = null;
      setIssue(kind);
      notifyHttpError(error instanceof ReceiptUnconfirmed ? error.reason : error);
    },
  });

  const submit = async (input?: Omit<CategoryAssignmentCommand, "requestKey">) => {
    if (pending.current || !isCurrent()) return false;
    const command = attempt.current ?? (input && { ...input, requestKey: crypto.randomUUID() });
    if (!command) return false;
    const recover = Boolean(attempt.current);
    pending.current = true;
    attempt.current = command;
    try {
      await mutation.mutateAsync({ command, recover });
      return isCurrent();
    } catch {
      return false;
    } finally {
      pending.current = false;
    }
  };

  return { query, canRead, issue, clearIssue: () => setIssue(null), submit, pending: mutation.isPending };
}
