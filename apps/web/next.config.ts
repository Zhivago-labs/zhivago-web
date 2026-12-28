import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  transpilePackages: ["@zhivago/shared"],
  devIndicators: false,
  // Foto otimizada fica 31 dias pronta na rede da Netlify (o padrão são 4 h). Trocar uma imagem de
  // public/ usada por endereço fixo pede um nome de arquivo novo.
  images: { minimumCacheTTL: 60 * 60 * 24 * 31 },
  // 10 photos × 20 MB plus multipart fields; matches the existing API image limits.
  experimental: { serverActions: { bodySizeLimit: "210mb" } },
  turbopack: {
    root: path.join(__dirname, "../.."),
  },
};

export default nextConfig;
