// Apply the iOS ads settings before Expo starts React Native or UMP.
// Google: /admob/ios/global-settings and /admob/ios/privacy/strategies.
const { withAppDelegate } = require('expo/config-plugins');

const marker = '// Astro Kargo: limited ads before SDK initialization.';
const launch = /(^([ \t]*)public override func application\(\r?\n[\s\S]*?didFinishLaunchingWithOptions launchOptions:[^\r\n]+\r?\n[ \t]*\) -> Bool \{)/m;

function configureAppDelegate(source) {
  if (source.includes(marker)) {
    if (!source.includes('import GoogleMobileAds') ||
        !source.includes('UserDefaults.standard.set(0, forKey: "gad_has_consent_for_cookies")') ||
        !source.includes('MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)')) {
      throw new Error('Astro Kargo: incomplete limited-ads AppDelegate configuration');
    }
    return source;
  }
  if (!/^import React$/m.test(source) || !launch.test(source)) {
    throw new Error('Astro Kargo: Expo AppDelegate changed; cannot safely configure limited ads at launch');
  }
  let updated = source;
  if (!/^import Foundation$/m.test(updated)) updated = updated.replace(/^import React$/m, 'import Foundation\nimport React');
  if (!/^import GoogleMobileAds$/m.test(updated)) updated = updated.replace(/^import React$/m, 'import GoogleMobileAds\nimport React');
  return updated.replace(launch, (_match, signature, indent) => [
    signature,
    indent + '  ' + marker,
    indent + '  UserDefaults.standard.set(0, forKey: "gad_has_consent_for_cookies")',
    indent + '  MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)',
  ].join('\n'));
}

function withAstroLimitedAds(config) {
  return withAppDelegate(config, cfg => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('Astro Kargo: a Swift AppDelegate is required for the iOS limited-ads settings');
    }
    cfg.modResults.contents = configureAppDelegate(cfg.modResults.contents);
    return cfg;
  });
}

module.exports = withAstroLimitedAds;
module.exports.configureAppDelegate = configureAppDelegate;
