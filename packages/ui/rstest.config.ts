import { pluginReact } from "@rsbuild/plugin-react";
import { defineConfig } from "@rstest/core";

// Node is enough. React's server renderer needs no DOM.
export default defineConfig({ plugins: [pluginReact()] });
