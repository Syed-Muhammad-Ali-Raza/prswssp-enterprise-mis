import path from "node:path";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(process.cwd(), "../.."),
  transpilePackages: [
    "@prswssp/ui",
    "@prswssp/api-client",
    "@prswssp/auth",
    "@prswssp/shared-types",
    "@prswssp/validation",
    "@prswssp/utilities",
  ],
};

export default nextConfig;
