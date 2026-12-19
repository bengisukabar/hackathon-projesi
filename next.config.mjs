/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // better-sqlite3 native modülü server bundle'ına dahil edilmemeli.
    serverComponentsExternalPackages: ["better-sqlite3"],
  },
};

export default nextConfig;
