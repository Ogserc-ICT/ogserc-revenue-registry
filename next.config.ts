import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // CLAUDE.md already holds the project rules; do not generate AGENTS.md.
  agentRules: false,
  // Seed and reference data are read by server code only.
  serverExternalPackages: ["postgres", "bcryptjs"],
  // Files the PDF routes read from disk at run time.
  outputFileTracingIncludes: { "/print/**": ["./public/fonts/dejavu/*.ttf", "./public/brand/*.png"] },
};

export default nextConfig;
