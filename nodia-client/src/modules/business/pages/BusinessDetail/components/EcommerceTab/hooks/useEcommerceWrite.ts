import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CanceledError, isCancel } from "axios";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { sileo } from "sileo";
import { getHttpErrorMessage, notifyHttpError } from "../../../../../../../config/httpFeedback";
import i18n from "../../../../../../../translate";
import {
  ecommerceError, isEcommerceAccessError, isUncertainEcommerceWrite, readEcommerceReceipt, sendEcommerceCommand,
} from "../infrastructure/services";
import { assertEcommerceSession, ecommerceKeys, ownsEcommerceSession, useActiveEcommerce } from "../infrastructure/useServices";
import type { EcommerceCommand, EcommerceScope } from "../types";

type Attempt<Result> = { command: EcommerceCommand<Result>; requestKey: string; recover: boolean };

export function useEcommerceWrite<Result>(scope: EcommerceScope, successMessage: string) {
  const active = useActiveEcommerce(scope);
  const client = useQueryClient();
  const mounted = useRef(false);
  const locked = useRef(false);
  const [uncertain, setUncertain] = useState<Attempt<Result>>();
  const [failure, setFailure] = useState<unknown>(null);
  const mutation = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async ({ command, requestKey, recover }: Attempt<Result>) => {
      if (!mounted.current) throw new CanceledError("Ecommerce editor closed");
      assertEcommerceSession(scope);
      if (recover && !command.recoverByReplay) {
        const stored = await readEcommerceReceipt(scope, command, requestKey);
        if (stored !== null) return stored;
        if (!mounted.current) throw new CanceledError("Ecommerce editor closed");
        assertEcommerceSession(scope);
      }
      return sendEcommerceCommand(scope, command, requestKey);
    },
  });

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const perform = async (attempt: Attempt<Result>) => {
    if (locked.current || !active) return undefined;
    locked.current = true;
    try {
      setFailure(null);
      const result = await mutation.mutateAsync(attempt);
      if (!mounted.current || !ownsEcommerceSession(scope)) return undefined;
      setUncertain(undefined);
      sileo.success({ title: i18n.t(successMessage) });
      return result;
    } catch (error) {
      if (!mounted.current || !ownsEcommerceSession(scope) || isCancel(error)) return undefined;
      setFailure(error);
      const storeId = attempt.command.storeId;
      if (storeId && isEcommerceAccessError(error)) {
        void client.invalidateQueries({ queryKey: ecommerceKeys.detail({ ...scope, storeId }), exact: true });
      }
      setUncertain(isUncertainEcommerceWrite(error) ? { ...attempt, recover: true } : undefined);
      notifyHttpError(error);
      return undefined;
    } finally {
      locked.current = false;
    }
  };

  const save = (command: EcommerceCommand<Result>) =>
    uncertain ? Promise.resolve(undefined) : perform({ command, requestKey: crypto.randomUUID(), recover: false });
  const retry = () => uncertain ? perform(uncertain) : Promise.resolve(undefined);

  const error = useMemo(() => ecommerceError(failure), [failure]);
  return {
    save,
    retry,
    disabled: !active || isEcommerceAccessError(failure),
    uncertain: Boolean(uncertain),
    pending: mutation.isPending,
    message: failure ? getHttpErrorMessage(failure) : undefined,
    error,
    clearError: () => setFailure(null),
  };
}
