import type { Metadata } from "next";
import BitRot from "./BitRot";

export const metadata: Metadata = {
  title: "Bit Rot — Nathan Ulrich",
  description: "Set a word in any typeface as a pixel grid, edit it pixel by pixel, and resolve it back into the real letterforms.",
};

export default function BitRotPage() {
  return <BitRot />;
}
