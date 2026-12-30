// A local bundle must stay local even when opened over a LAN.
export const hosted = import.meta.env?.VITE_UPNEXT_HOSTED === "1";
export const uploadMB = hosted ? 3 : 5;
