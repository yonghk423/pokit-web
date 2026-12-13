import { defineConfig } from "vite";

// Storybook is built into public/storybook. Never copy the parent site into it.
export default defineConfig({ publicDir: false });
