const { transform } = require("@solidjs/compiler");

/** @this {import("webpack").LoaderContext<import("@solidjs/compiler").TransformOptions>} */
module.exports = function solidLoader(source) {
  const { code, map } = transform(source, {
    ...this.getOptions(),
    filename: this.resourcePath,
    sourceMap: this.sourceMap,
  });
  this.callback(null, code, map ? JSON.parse(map) : undefined);
};
