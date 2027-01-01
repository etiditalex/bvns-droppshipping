/** @type {import('next').NextConfig} */
const { allOptimizableImageHosts } = require("./lib/image-hosts");

const isProd = process.env.NODE_ENV === "production";

const imageRemotePatterns = allOptimizableImageHosts().map((hostname) => ({
  protocol: "https",
  hostname,
  pathname: "/**",
}));

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self' https://payment.intasend.com https://sandbox.intasend.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  `script-src 'self' https://accounts.google.com/gsi/client https://apis.google.com https://www.gstatic.com 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' https://accounts.google.com/gsi/style https://www.gstatic.com https://fonts.googleapis.com 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://accounts.google.com/gsi/ https://apis.google.com https://www.google.com https://www.gstatic.com https://shopping.google.com https://*.supabase.co https://*.supabase.in",
  "frame-src https://accounts.google.com/gsi/ https://www.google.com https://apis.google.com https://www.gstatic.com https://shopping.google.com",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

const nextConfig = {
  outputFileTracingIncludes: {
    "/api/newsletter": ["./public/brand/bvns-logo.jpg"],
    "/api/admin/sign-in": ["./public/brand/bvns-logo.jpg"],
    "/api/admin/sign-in/resend": ["./public/brand/bvns-logo.jpg"],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  turbopack: {
    root: __dirname,
  },
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/.well-known/apple-developer-merchantid-domain-association",
        headers: [{ key: "Content-Type", value: "application/text" }],
      },
      { source: "/", has: [{type:"query",key:"q"}], headers: [{ key:"X-Robots-Tag",value:"noindex, follow" }] },
      { source: "/account/:path*", headers: [{ key:"X-Robots-Tag",value:"noindex, nofollow" }] },
      { source: "/order/:path*", headers: [{ key:"X-Robots-Tag",value:"noindex, nofollow" }] },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  images: {
    // Serve local assets and supplier CDN images without a metered /_next/image hop.
    unoptimized: true,
    remotePatterns: imageRemotePatterns,
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
    deviceSizes: [360, 420, 640, 750, 828, 1080, 1200, 1600, 1920],
    imageSizes: [48, 64, 96, 128, 160, 256, 320, 384],
  },
};

module.exports = nextConfig;
