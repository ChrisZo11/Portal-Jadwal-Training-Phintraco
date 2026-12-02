import { getScheduleData } from "@/lib/schedule";
import { DEFAULT_SITE_SETTINGS, type SchedulePayload } from "@/types/schedule";
import { PublicScheduleClient } from "@/components/public/PublicScheduleClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let data: SchedulePayload = {
    months: [],
    settings: DEFAULT_SITE_SETTINGS,
  };

  try {
    data = await getScheduleData();
  } catch (err) {
    console.error("[HomePage] Failed to load schedule data:", err);
  }

  return <PublicScheduleClient initialData={data} />;
}
