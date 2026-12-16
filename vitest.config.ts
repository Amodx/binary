import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "binary",
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
