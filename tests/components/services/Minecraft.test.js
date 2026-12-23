import { describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import Minecraft from "@/components/services/Minecraft.vue";
import Generic from "@/components/services/Generic.vue";

const show = async (item, body, status = 200) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(body && JSON.stringify(body), { status })),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  const card = mount(Minecraft, {
    props: {
      item: {
        name: "Server",
        logo: "logo.png",
        host: "mc.example.com",
        ...item,
      },
    },
    global: { components: { Generic }, provide: { config: () => ({}) } },
  });
  await flushPromises();
  return { card, ...card.findComponent(Generic).props() };
};

describe("Minecraft", () => {
  it("asks mcsrvstat.us by default", async () => {
    const { subtitle, status } = await show(
      {},
      {
        online: true,
        players: { online: 3, max: 20 },
        software: "Paper",
        version: "1.21",
      },
    );

    expect(fetch).toHaveBeenCalledWith(
      "https://api.mcsrvstat.us/3/mc.example.com",
    );
    expect(subtitle).toBe("3/20 players | Paper | 1.21");
    expect(status.state).toBe("online");
  });

  it("reads an online server from MCAPI.TR", async () => {
    const { item, subtitle, status } = await show(
      { provider: "mcapi" },
      {
        online: true,
        players: { online: 3, max: 20 },
        version: { name: "§aPaper §f1.21", protocol: 767 },
        favicon: "data:image/png;base64,AAAA",
      },
    );

    expect(fetch).toHaveBeenCalledWith(
      "https://mcapi.tr/api/v1/status/mc.example.com",
    );
    expect(subtitle).toBe("3/20 players | Paper 1.21");
    expect(item.logo).toBe("data:image/png;base64,AAAA");
    expect(status.state).toBe("online");
  });

  it("shows a 404 from MCAPI.TR as an offline server, not as an error", async () => {
    const { card, item, subtitle, status } = await show(
      { provider: "mcapi" },
      { online: false, players: null, version: null, favicon: null },
      404,
    );

    expect(card.vm.serverError).toBe(false);
    expect(status.state).toBe("offline");
    expect(subtitle).toBeFalsy();
    expect(item.logo).toBe("logo.png");
  });

  it.each([
    ["a rate limit", { error: "Too many requests" }, 429],
    ["a 404 that is not a status", null, 404],
  ])("reports %s as an error", async (_, body, status) => {
    const { card } = await show({ provider: "mcapi" }, body, status);

    expect(card.vm.serverError).toBe(true);
  });

  it("sends nothing for an unknown provider", async () => {
    const { card } = await show({ provider: "other" }, {});

    expect(fetch).not.toHaveBeenCalled();
    expect(card.vm.serverError).toBe(true);
  });
});
