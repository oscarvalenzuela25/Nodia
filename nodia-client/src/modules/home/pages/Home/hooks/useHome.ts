import { useMemo, useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { AxiosError } from "axios";
import {
  getModulePath,
  getTranslatedName,
  getModuleIcon,
} from "../../../../../store/generalSettings";
import { useVisibleModulesFromContext } from "../../../../../store/generalSettings/useGeneralSettings";
import { getModuleDescriptionTranslation, normalizeModulePath } from "../../../../../store/generalSettings/helpers";
import type {
  ModuleContext,
  ModuleGroupContext,
} from "../../../../../store/generalSettings/types";
import { useAuthorizationContext } from "../../../../../services/authorizationService";

const useHome = () => {
  const { t, i18n } = useTranslation(["home", "core"]);
  const { data, isError, error, errorUpdatedAt, refetch, isLoading, isFetching } = useAuthorizationContext({
    refreshOnEntry: true,
  });
  const userModules = useVisibleModulesFromContext(data);
  const currentLang = i18n.language || "es";
  const hasError = isError || (!data && isFetching && errorUpdatedAt > 0);

  const catalog = useMemo(() => userModules.map(group => ({
    group,
    destinations: group.modules.map(module => ({ module, path: getModulePath(module) }))
      .filter(({ path }) => normalizeModulePath(path) !== "/"),
  })).filter(({ destinations }) => destinations.length > 0), [userModules]);

  const errorMessage = useMemo(() => {
    if (!error) return null;
    const axiosError = error as AxiosError<{ message?: string; error?: string }>;
    if (axiosError.response?.data?.message) {
      return axiosError.response.data.message;
    }
    return null;
  }, [error]);

  const getGroupTitle = useCallback(
    (group: ModuleGroupContext): string => {
      const translated = getTranslatedName(
        group.translates,
        group.module_group_key,
        currentLang
      );
      if (translated !== group.module_group_key) {
        return translated;
      }
      const candidate = `home:${group.module_group_key.toLowerCase().replace(/[-_]/g, "_")}`;
      const i18nVal = t(candidate);
      if (i18nVal && i18nVal !== candidate) {
        return i18nVal;
      }
      return group.module_group_key;
    },
    [currentLang, t]
  );

  const getModuleTitle = useCallback(
    (module: ModuleContext): string => {
      const translated = getTranslatedName(
        module.translates,
        module.key,
        currentLang
      );
      if (translated !== module.key) {
        return translated;
      }
      const candidate = `home:${module.key.toLowerCase().replace(/[-_]/g, "_")}_title`;
      const i18nVal = t(candidate);
      if (i18nVal && i18nVal !== candidate) {
        return i18nVal;
      }
      return module.key;
    },
    [currentLang, t]
  );

  const getModuleDesc = useCallback(
    (module: ModuleContext): string | null => {
      const description = getModuleDescriptionTranslation(module.translates);
      if (!description) return null;
      const preferred = currentLang.startsWith("en") ? "en" : "es";
      const secondary = preferred === "en" ? "es" : "en";
      return description[preferred]?.trim() || description[secondary]?.trim() || null;
    },
    [currentLang]
  );

  return {
    t,
    catalog,
    hasError,
    errorMessage,
    isLoading: isLoading && !hasError,
    isFetching,
    refetchAuthContext: refetch,
    getGroupTitle,
    getModuleTitle,
    getModuleDesc,
    getModuleIcon,
  };
};

export default useHome;
