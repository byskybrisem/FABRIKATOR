/** Ana ekran ve kilit ekranı widget'ı. Veri, uygulamayla paylaşılan anahtarlık grubundan okunur (App Group gerekmez). */
module.exports = {
  type: "widget",
  name: "SonTekrarWidget",
  bundleIdentifier: ".widget",
  deploymentTarget: "17.0",
  entitlements: {
    "keychain-access-groups": ["$(AppIdentifierPrefix)com.lvstedy.ritim.shared"],
  },
};
