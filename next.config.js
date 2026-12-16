/** @type {import('next').NextConfig} */
const nextConfig = {
  // next lint (Next 13) is incompatible with ESLint 9; lint runs via `npm run lint` instead.
  eslint: {
    ignoreDuringBuilds: true,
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
