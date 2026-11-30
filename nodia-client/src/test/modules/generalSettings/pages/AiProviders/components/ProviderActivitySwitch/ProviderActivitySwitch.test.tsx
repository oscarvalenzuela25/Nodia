import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { sileo } from "sileo";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ProviderActivitySwitch from "../../../../../../../modules/generalSettings/pages/AiProviders/components/ProviderActivitySwitch";
import i18n from "../../../../../../../translate";

vi.mock("sileo", () => ({ sileo: { success: vi.fn(), error: vi.fn() } }));

describe("ProviderActivitySwitch", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage("es");
  });

  it("toggles the saved intent from the keyboard with a stable accessible name", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <ProviderActivitySwitch providerName="OpenAI" active disabled={false} onChange={onChange} />,
    );
    const control = screen.getByRole("switch", { name: "Actividad de OpenAI" });
    expect(control).toBeChecked();
    await user.tab();
    expect(control).toHaveFocus();
    await user.keyboard("[Space]");
    expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(sileo.success).toHaveBeenCalledWith({ title: "Proveedor desactivado" });
    rerender(<ProviderActivitySwitch providerName="OpenAI" active={false} disabled={false} onChange={onChange} />);
    expect(screen.getByRole("switch", { name: "Actividad de OpenAI" })).not.toBeChecked();
    expect(screen.getByText("Inactivo")).toBeVisible();
  });

  it("preserves the stored state on failure, displays the server error and allows retry", async () => {
    const user = userEvent.setup();
    const headers = new AxiosHeaders();
    const config = { headers };
    const error = new AxiosError("Conflict", undefined, config, undefined, {
      status: 409, statusText: "Conflict", data: { message: "No se pudo guardar el cambio." }, config, headers,
    });
    const onChange = vi.fn().mockRejectedValueOnce(error).mockResolvedValue(undefined);
    const navigate = vi.fn();
    render(
      <div onClick={navigate}>
        <ProviderActivitySwitch providerName="OpenAI" active disabled={false} onChange={onChange} />
      </div>,
    );
    const control = screen.getByRole("switch", { name: "Actividad de OpenAI" });
    await user.click(screen.getByText("Activo"));
    await waitFor(() => expect(sileo.error).toHaveBeenCalledWith(expect.objectContaining({ description: "No se pudo guardar el cambio." })));
    expect(control).toBeChecked();
    expect(navigate).not.toHaveBeenCalled();
    expect(sileo.success).not.toHaveBeenCalled();
    await user.click(control);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(sileo.success).toHaveBeenCalledOnce();
  });
});
