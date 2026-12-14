const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { join } = require('node:path');
const { configureAppDelegate } = require('./with-astro-limited-ads.cjs');

test('limited ads settings insert into actual Expo Swift template before Expo startup', () => {
  const tar = join(require.resolve('expo/package.json'), '..', 'template.tgz');
  const template = execFileSync('tar', ['-xOzf', tar, 'package/ios/HelloWorld/AppDelegate.swift'], { encoding: 'utf8' });
  const swift = configureAppDelegate(template);
  assert.match(swift, /^import GoogleMobileAds$/m);
  const cookie = swift.indexOf('UserDefaults.standard.set(0, forKey: "gad_has_consent_for_cookies")');
  const firstParty = swift.indexOf('MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)');
  const frameworkStartup = swift.indexOf('let delegate = ReactNativeDelegate()');
  assert.ok(cookie > 0 && firstParty > cookie && frameworkStartup > firstParty);
  assert.doesNotMatch(swift, /requestTrackingAuthorization/);
  assert.equal(configureAppDelegate(swift), swift);
});

test('a changed template or incomplete native configuration fails closed', () => {
  assert.throws(() => configureAppDelegate('import React\nfunc unknown() {}'), /cannot safely configure/);
  assert.throws(() => configureAppDelegate('// Astro Kargo: limited ads before SDK initialization.'), /incomplete/);
});
