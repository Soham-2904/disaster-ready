/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Leaflet ships ESM that needs transpilation in some setups
  transpilePackages: ["react-leaflet"],
};

export default nextConfig;
