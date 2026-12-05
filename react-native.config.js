// Android keeps the existing native dependency set. iOS links Firebase only for a configured build.
const ios = process.env.FABRIKATOR_FIREBASE_IOS_PLIST?.trim();
module.exports = {
  dependencies: Object.fromEntries(["app", "analytics", "crashlytics"].map((name) => [
    "@react-native-firebase/" + name,
    { platforms: { android: null, ...(ios ? {} : { ios: null }) } },
  ])),
};
