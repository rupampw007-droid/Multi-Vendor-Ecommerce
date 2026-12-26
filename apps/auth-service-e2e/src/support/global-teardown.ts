// The suite attaches to an existing server. Its owner controls its lifetime.
module.exports = async function () {
  console.log(globalThis.__TEARDOWN_MESSAGE__);
};
