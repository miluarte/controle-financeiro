import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  // O app abre em / (start_url de quem instalou antes). Redirecionar no servidor faz o iPhone carregar
  // o HTML do Início, que traz o theme-color rosa da barra de status (lib/hero-viewport.ts).
  async redirects() {
    return [{ source: '/', destination: '/home', permanent: false }]
  },
};

export default withSerwist(nextConfig);
