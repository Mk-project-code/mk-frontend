/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "storagecdnpublicprod.blob.core.windows.net" },
      { protocol: "https", hostname: "cdn.ocs.ca" },
    ],
  },
};

export default nextConfig;
