import { describe, expect, it } from "vitest";
import { nodiaAiEligibilityReasonKey, nodiaAiRunErrorKey } from "../../../../modules/nodiaAi/infrastructure/eligibilityPresentation";
import i18n from "../../../../translate";

describe("NodiaAI public eligibility reasons", () => {
  it.each([
    "runtime_busy", "session_required", "adapter_transport_unavailable", "adapter_unconfigured",
    "codex_session_required", "codex_session_unverified", "codex_model_unavailable", "codex_runtime_unavailable", "codex_protocol_invalid",
    "runtime_unconfigured", "adapter_connection_unavailable", "adapter_mode_unsupported",
    "model_unavailable", "model_option_mismatch", "thinking_level_unsupported",
    "adapter_protocol_unverified", "mcp_adapter_unverified", "adapter_invalid_observation", "adapter_invalid_response",
    "api_configuration_unavailable", "api_model_unavailable", "api_credential_unavailable",
  ])("maps the public %s category to translated feedback in both languages", reason => {
    const key = nodiaAiEligibilityReasonKey(`nodia_ai:${reason}`);
    expect(key).not.toBe("selection_unavailable");
    expect(i18n.exists(`nodiaAi:${key}`, { lng: "es" })).toBe(true);
    expect(i18n.exists(`nodiaAi:${key}`, { lng: "en" })).toBe(true);
  });

  it.each([null, undefined, "private text", "toString", "__proto__", "nodia_ai:adapter_unavailable"])("does not reflect absent or unmapped reason %s", reason => {
    expect(nodiaAiEligibilityReasonKey(reason)).toBe("selection_unavailable");
  });
});

describe("NodiaAI public run feedback", () => {
  it("maps supported run errors to translated actionable feedback", () => {
    const categories = ["api_configuration_unavailable", "api_model_unavailable", "api_credential_unavailable",
      "api_provider_rate_limited", "api_provider_credential_rejected", "api_provider_rejected", "api_response_invalid",
      "api_response_incomplete", "api_response_limit", "api_payload_limit", "api_json_limit", "api_json_invalid",
      "api_tool_budget_exhausted", "api_exchange_budget_exhausted", "api_image_invalid", "api_image_effort_unsupported",
      "api_result_unknown", "api_runtime_start_failed", "api_acceptance_invalid", "compaction_invalid", "context_limit",
      "deadline_exceeded", "runtime_busy", "eligibility_changed", "stage_failed"];
    for (const category of categories) {
      const key = nodiaAiRunErrorKey(`nodia_ai:${category}`);
      expect(key).not.toBeNull();
      expect(i18n.exists(`nodiaAi:${key}`, { lng: "es" })).toBe(true);
      expect(i18n.exists(`nodiaAi:${key}`, { lng: "en" })).toBe(true);
    }
  });
  it("distinguishes a deadline before dispatch only when the public counter is zero", () => {
    const code = "nodia_ai:deadline_exceeded";
    const beforeDispatch = nodiaAiRunErrorKey(code, 0);
    expect(beforeDispatch).toBe("run_errors.deadline_before_dispatch");
    expect(i18n.exists(`nodiaAi:${beforeDispatch}`, { lng: "es" })).toBe(true);
    expect(i18n.exists(`nodiaAi:${beforeDispatch}`, { lng: "en" })).toBe(true);
    expect(nodiaAiRunErrorKey(code, 1)).toBe("run_errors.deadline_exceeded");
    expect(nodiaAiRunErrorKey(code)).toBe("run_errors.deadline_exceeded");
    expect(nodiaAiRunErrorKey("nodia_ai:api_provider_rejected", 0)).toBe("api_errors.provider_rejected");
  });
  it("never displays arbitrary upstream text, missing codes or prototype properties", () => {
    for (const code of [null, undefined, "private provider response", "nodia_ai:new_unmapped_error", "toString", "__proto__"])
      expect(nodiaAiRunErrorKey(code)).toBeNull();
  });
});
