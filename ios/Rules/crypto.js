// JavaScriptCore passes UUID generation and SHA-256 through to Foundation and CryptoKit.
exports.randomUUID = () => globalThis.myChefUUID();
exports.createHash = (algorithm) => {
  if (algorithm !== "sha256") throw new Error("Expected SHA-256");
  let input = "";
  return {
    update(value) {
      input += value;
      return this;
    },
    digest(format) {
      if (format !== "hex") throw new Error("Expected hex");
      return globalThis.myChefDigest(input);
    },
  };
};
