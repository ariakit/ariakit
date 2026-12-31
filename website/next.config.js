import path from "node:path";
import { fileURLToPath } from "node:url";
import pagesConfig from "./build-pages/config.js";
import PagesWebpackPlugin from "./build-pages/pages-webpack-plugin.js";
import { redirects } from "./redirects.js";

/** @type {import("next").NextConfig} */
const nextConfig = {
  redirects,
  experimental: {
    webpackBuildWorker: true,
    serverComponentsExternalPackages: [
      "@babel/core",
      "@babel/types",
      "@babel/preset-env",
      "@babel/preset-react",
      "@babel/preset-typescript",
      "typescript",
      "ts-morph",
      "onigasm",
      "shiki",
      "vscode-oniguruma",
      "vscode-textmate",
    ],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "img.clerk.com" }],
  },
  transpilePackages: ["@ariakit/*"],
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  webpack(config, context) {
    // Vercel restores `.next/cache` from the previous deployment, and webpack's
    // persistent filesystem cache can come back with a context entry whose
    // `hash` is undefined, crashing the build in
    // `FileSystemInfo._resolveContextTsh`. A crashed build never uploads a new
    // cache, so every later build restores the same broken one and fails the
    // same way until someone clears it by hand. Keeping the cache in memory for
    // builds persists nothing for the next build to restore. `next dev` still
    // gets the filesystem cache, since it is never restored across machines.
    if (!context.dev) {
      config.cache = { type: "memory" };
    }

    if (context.isServer) {
      config.plugins.push(
        new context.webpack.DefinePlugin({
          "process.env.NEXT_BUILD_ID": JSON.stringify(context.buildId),
        }),
      );
    }

    if (!context.isServer) {
      config.plugins.unshift(new PagesWebpackPlugin(pagesConfig));
    }
    config.module.rules.push({
      test: /\.wasm$/,
      type: "asset/resource",
      generator: {
        filename: context.dev
          ? "static/wasm/[name][ext]"
          : "static/wasm/[name].[contenthash][ext]",
      },
    });
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };
    config.module.unknownContextCritical = false;
    config.module.exprContextCritical = false;

    // Ignore optional dependencies that pnpm doesn't hoist
    config.resolve.alias = {
      ...config.resolve.alias,
      sugarss: false,
      babylon: false,
    };

    // Compile Solid JSX before Next's SWC loader handles TypeScript and React.
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    config.module.rules.push({
      enforce: "pre",
      test: /\.tsx$/,
      include: [
        /\.solid\.tsx$/,
        path.resolve(__dirname, "../packages/ariakit-solid/src"),
        path.resolve(__dirname, "../packages/ariakit-solid-components/src"),
        path.resolve(__dirname, "../packages/ariakit-solid-store/src"),
        path.resolve(__dirname, "../packages/ariakit-solid-utils/src"),
      ],
      loader: path.resolve(__dirname, "build-pages/solid-loader.cjs"),
      options: { generate: context.isServer ? "ssr" : "dom", dev: context.dev },
    });

    return config;
  },
};

export default nextConfig;
