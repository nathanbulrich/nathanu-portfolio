"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import SideNav from "./SideNav";

// Full-screen tools (like /bit-rot) render without the site's side navigation.
const BARE = ["/bit-rot"];

export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  if (BARE.some((p) => pathname === p || pathname.startsWith(p + "/"))) return <>{children}</>;
  return (
    <>
      <SideNav />
      <div className="lg:ml-[228px]">{children}</div>
    </>
  );
}
