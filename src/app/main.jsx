import { render } from "preact";
import { useEffect, useState, useErrorBoundary } from "preact/hooks";
import { api, scope } from "./client.js";
import { Onboarding } from "./onboarding.jsx";
import { Logo, Button } from "./parts.jsx";
import { WorkspaceApp } from "./workspace.jsx";

function App() {
  const [user, setUser] = useState(undefined),
    [err, error] = useState("");
  const [crash] = useErrorBoundary((e) => {
    if (import.meta.env.DEV) console.error(e);
  });
  const destination = location.hash.slice(1);
  function enter(session, route) {
    if (route !== undefined) history.replaceState(null, "", route ? "#" + route : "/app/");
    scope(session?.id);
    setUser(session);
  }
  useEffect(() => {
    api("session")
      .then((session) => enter(session))
      .catch((e) => error(e.message));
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
    <WorkspaceApp key={user.id} initial={user} exit={() => enter(null, "")} />
  ) : (
    <Onboarding enter={enter} destination={destination} />
  );
}
render(<App />, document.getElementById("app"));
