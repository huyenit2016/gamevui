/** @type {import('next').NextConfig} */
const API = process.env.LOFI_API_URL || "http://127.0.0.1:8000";
const nextConfig = {
  reactStrictMode: true,
  // Mặc định trình duyệt gọi /api/* trên cùng cổng 3000, Next chuyển tiếp sang FastAPI (không lo CORS).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },
};
export default nextConfig;
