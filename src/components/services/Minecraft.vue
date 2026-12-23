<template>
  <Generic :item="displayItem" :subtitle="subtitle" :status="status" />
</template>

<script>
import service from "@/mixins/service.js";

const httpError = (response) =>
  new Error(`Failed to fetch resource: (${response.status} error)`);

// Each provider returns the server in the shape of mcsrvstat.us, the default.
const PROVIDERS = {
  mcsrvstat: {
    url: "https://api.mcsrvstat.us/3",
    async read(response) {
      if (!response.ok) {
        throw httpError(response);
      }
      return response.json();
    },
  },
  mcapi: {
    url: "https://mcapi.tr/api/v1/status",
    async read(response) {
      // An offline server is a 404 that still carries its JSON status.
      const server =
        response.ok || response.status === 404
          ? await response.json().catch(() => null)
          : null;
      if (typeof server?.online !== "boolean") {
        throw httpError(response);
      }
      return {
        online: server.online,
        icon: server.favicon,
        players: server.players,
        // Servers can put color codes in their version name.
        version: server.version?.name?.replace(/§./g, "").trim(),
      };
    },
  },
};

// card-contract: off fetch -- a third-party public API, which rejects the proxy credentials and headers
export default {
  name: "Minecraft",
  mixins: [service],
  data: () => ({
    server: null,
    serverError: null,
  }),
  computed: {
    online() {
      return !this.serverError && this.server?.online === true;
    },
    displayItem() {
      const icon =
        this.item.useServerIcon !== false && this.online && this.server.icon;
      return icon ? { ...this.item, logo: icon } : this.item;
    },
    subtitle() {
      if (!this.online) {
        return null;
      }
      const { software, version, players } = this.server;
      return [
        `${players?.online ?? 0}/${players?.max ?? 0} players`,
        software,
        version,
      ]
        .filter(Boolean)
        .join(" | ");
    },
    status() {
      if (this.serverError !== false) {
        return this.reachabilityStatus();
      }
      return this.online
        ? { state: "online", label: "online" }
        : { state: "offline", label: "offline" };
    },
  },
  methods: {
    fetchData() {
      if (!this.requireConfig("host")) {
        return;
      }
      const name = this.item.provider || "mcsrvstat";
      const provider = PROVIDERS[name];
      if (!provider) {
        console.error(`Unknown Minecraft provider "${name}" in config.yml`);
        this.serverError = true;
        return;
      }
      const api = this.item.endpoint ? this.endpoint : provider.url;
      return this.load(
        fetch(`${api}/${this.item.host}`)
          .then((response) => provider.read(response))
          .then((server) => {
            this.server = server;
          }),
      );
    },
  },
};
</script>
