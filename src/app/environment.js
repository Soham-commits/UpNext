// A local bundle must stay local even when opened over a LAN.
export const hosted = import.meta.env?.VITE_UPNEXT_HOSTED === "1";
// A hosted site can be closed to new profiles. Local copies are always open.
export const signups = !(hosted && import.meta.env?.VITE_UPNEXT_PRIVATE === "1");
export const uploadMB = hosted ? 3 : 5;
