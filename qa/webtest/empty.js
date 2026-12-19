module.exports = new Proxy({}, { get: (t, k) => (k === "__esModule" ? true : k === "default" ? {} : () => ({})) });
