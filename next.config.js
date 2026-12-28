/** @type {import('next').NextConfig} */
const nextConfig = {
  // next lint (Next 13) is incompatible with ESLint 9; lint runs via `npm run lint` instead.
  eslint: {
    ignoreDuringBuilds: true,
  },
  // The host's booking requests and reservations are one Bookings page now,
  // and saved homes are switched off (app/libs/features.ts)
  async redirects() {
    return [
      { source: "/requests", destination: "/bookings", permanent: false },
      { source: "/reservations", destination: "/bookings", permanent: false },
      { source: "/favourites", destination: "/", permanent: false },
    ];
  },
  // Stops other sites showing ours in a frame, and guessing at file types
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  }
};

module.exports = nextConfig;
