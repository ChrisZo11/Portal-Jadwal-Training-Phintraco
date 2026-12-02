import type { Metadata } from "next";
import PinGate from "@/components/admin/PinGate";

export const metadata: Metadata = {
  title: "Panel Admin HR",
  description:
    "Panel Admin HR untuk mengelola jadwal training bulanan, flyer, bank data, dan kontak Phintraco Group.",
};

export default function AdminPage() {
  return <PinGate />;
}
