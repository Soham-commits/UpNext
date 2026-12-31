import { handleSchedule } from "@vercel/schedules";
import { cloudApi } from "../server/cloud.js";

// Private: only Vercel's scheduler can call this. See "schedules" in vercel.json.
let service;
export const POST = handleSchedule(async () => {
  if (!process.env.UPNEXT_VAULT_KEY) return;
  service ||= cloudApi({ secret: process.env.UPNEXT_VAULT_KEY });
  const count = await service.tick();
  console.log("Routines run", count);
});
