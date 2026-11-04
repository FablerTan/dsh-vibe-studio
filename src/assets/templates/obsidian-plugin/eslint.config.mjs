import { defineConfig } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
  ...obsidianmd.configs.recommended,
  {
    languageOptions: {
      parserOptions: { projectService: { allowDefaultProject: ["eslint.config.*"] } },
    },
    rules: {
      // 声明式设置 API（getSettingDefinitions）要求 Obsidian 1.13+；本脚手架默认 minAppVersion 1.7.2，
      // 仍用经典 PluginSettingTab。把最低版本提到 1.13+ 后可以删掉这条关闭、改用声明式 API。
      "obsidianmd/settings-tab/prefer-setting-definitions": "off",
    },
  },
]);
