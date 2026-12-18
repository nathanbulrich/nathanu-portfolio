import type { NextConfig } from "next";
import { withDialKit } from "dialkit/next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: '/images/optimized/:path*',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    }];
  },
};

// withDialKit lets the panel's Save button write tuned values back to source in dev.
export default withDialKit(nextConfig);
