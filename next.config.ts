import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config) => {
    config.resolve.alias = { ...config.resolve.alias, canvas: false };
    return config;
  },
  // The local Claude bridge isn't part of the site build.
  outputFileTracingExcludes: { "*": ["bridge/**", "node_modules/@anthropic-ai/**"] },
};

export default nextConfig;
