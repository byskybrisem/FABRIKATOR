// RNFirebase's bundled app plugin also edits Android and requires google-services.json.
// Use its pinned iOS mods for this iOS-only integration.
const { dirname, join } = require("node:path");
const sdk = dirname(require.resolve("@react-native-firebase/app/package.json"));
const { withFirebaseAppDelegate, withIosGoogleServicesFile } = require(join(sdk, "plugin/build/ios"));
module.exports = (config) => withIosGoogleServicesFile(withFirebaseAppDelegate(config));
