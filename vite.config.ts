import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    deps: {
      // tsdown <0.23 compatibility: resolve external dependency subpaths.
      // Remove to preserve subpath imports as written (the new default).
      // https://tsdown.dev/options/dependencies#deps-resolvedepsubpath
      resolveDepSubpath: true,
    },
    dts: {
      generator: "tsrs",
    },
    // exports/main/types are maintained in package.json with explicit types conditions.
    exports: false,
  },
  lint: {
    ignorePatterns: ["examples/**"],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  fmt: {
    // examples/ are exact renderer outputs, kept byte-for-byte.
    ignorePatterns: ["examples/**"],
  },
});
