const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const config = getDefaultConfig(__dirname);
const STUB = ["react-native-google-mobile-ads"];
config.resolver.assetExts.push("wasm");
const prev = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, name, platform) => {
  if (platform === "web" && STUB.some((m) => name === m || name.startsWith(m + "/")))
    return { type: "sourceFile", filePath: path.join(__dirname, "qa/webtest/empty.js") };
  return (prev ?? ctx.resolveRequest)(ctx, name, platform);
};
module.exports = config;
