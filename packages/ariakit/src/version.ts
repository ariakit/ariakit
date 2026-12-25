import packageJson from "../package.json" with { type: "json" };

/** The version of this program. */
export const version = packageJson.version;

/** The page that says how to use this program. npm links to it too. */
export const installUrl = packageJson.homepage;
