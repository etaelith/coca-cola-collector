export default {
  outputFileTracingRoot: process.cwd(),
  devIndicators: false,
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "sharp"],
  experimental: { serverActions: { bodySizeLimit: "54mb" } },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value:
              "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
          },
        ],
      },
    ];
  },
};
