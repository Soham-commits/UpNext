import { render } from "preact";
import { useEffect, useState, useErrorBoundary } from "preact/hooks";
import { api, scope } from "./client.js";
import { blank, initialPrefs, searchFromUrl } from "./domain.js";
import { Onboarding } from "./onboarding.jsx";
import { Logo, Button } from "./parts.jsx";
import { WorkspaceApp } from "./workspace.jsx";

function App() {
  const [user, setUser] = useState(undefined),
    [err, error] = useState("");
  const [legacy, setLegacy] = useState(false);
  const [setupPrefs, setSetupPrefs] = useState(null);
  const [crash] = useErrorBoundary((e) => {
    if (import.meta.env.DEV) console.error(e);
  });
  const destination = location.hash.slice(1);
  function browse(prefs, route = "jobs") {
    if (route === "jobs") history.replaceState(null, "", location.pathname + location.search + "#jobs");
    setUser({ guest: true, id: "guest", data: blank({}, prefs), documents: [] });
  }
  function enter(session, route, pending) {
    if (session?.username) setLegacy(false);
    scope(session);
    if (route !== undefined) history.replaceState(null, "", "/app/" + (route ? "#" + route : ""));
    setUser(session && { ...session, pending });
  }
  function leave(prefs = null) {
    setSetupPrefs(prefs);
    enter(null, "");
  }
  useEffect(() => {
    const boot = async () => {
      const result = await api("session");
      setLegacy(!!result?.legacy);
      const session = result?.legacy ? null : result;
      if (!session && /^(jobs|job|apply)(\/|$)/.test(destination)) {
        scope(null);
        browse(searchFromUrl(initialPrefs, location.search), destination);
      } else enter(session);
    };
    boot().catch((e) => error(e.message));
    const lock = () => leave();
    addEventListener("upnext:locked", lock);
    return () => removeEventListener("upnext:locked", lock);
  }, []);
  if (crash || err)
    return (
      <main class="opening">
        <div class="stack" style={{ maxWidth: "400px", padding: "24px" }}>
          <Logo />
          <h1>Let’s reconnect.</h1>
          <p>{err || "The workspace couldn’t open. Reload to try again."}</p>
          <Button onClick={() => location.reload()} arrow>
            Reload
          </Button>
        </div>
      </main>
    );
  if (user === undefined)
    return (
      <div class="opening" role="status">
        <img width="44" height="44" src="/upnext.svg" alt="Opening UpNext" />
      </div>
    );
  return user ? (
    <WorkspaceApp
      legacy={legacy}
      key={user.id + (user.session || "")}
      initial={user}
      enter={enter}
      exit={leave}
    />
  ) : (
    <Onboarding
      legacy={legacy}
      setupPrefs={setupPrefs}
      browse={browse}
      enter={enter}
      destination={destination}
    />
  );
}
render(<App />, document.getElementById("app"));
