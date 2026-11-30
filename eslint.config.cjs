const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");
module.exports = defineConfig([expo, { files: ["web/worker.template.js"], languageOptions: {globals: {__FILES__: "readonly"}} }, { ignores: ["dist/**", ".expo/**"] }]);
