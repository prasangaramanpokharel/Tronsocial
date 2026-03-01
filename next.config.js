/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Increase body size limit for large video uploads (applies to Server Actions and Route Handlers)
    serverActions: {
      bodySizeLimit: "500mb", // the file limit size for upload
    },
  },
}

module.exports = nextConfig
