import { waitUntil } from "@vercel/functions";
import { cloudApi } from "../server/cloud.js";

export const config = { api: { bodyParser: false } };
let service;
export default async function handler(req,res) {
  service ||= cloudApi({secret:process.env.UPNEXT_VAULT_KEY,background:waitUntil});
  return service.handle(req,res);
}
