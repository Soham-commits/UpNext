// Keep only one short-lived handoff. The session store is also cleared on browser exit.
chrome.alarms.onAlarm.addListener(async ({ name }) => {
  if (name !== "expire") return;
  const { handoff } = await chrome.storage.session.get("handoff");
  if (handoff && handoff.until <= Date.now()) await chrome.storage.session.remove("handoff");
});
