import { hosted, signups } from "./environment.js";
import { useState } from "preact/hooks";
import { LockKeyhole, UserRound, KeyRound } from "lucide-preact";
import { Modal, Field, ErrorText, Button, useApp } from "./parts.jsx";
import { api } from "./client.js";

// Credentials never enter a profile, résumé, saved search or exported JSON.
export function Access({ close, enter, initial = "login", data, file, reason, legacy }) {
  const [mode, setMode] = useState(signups || initial !== "start" ? initial : "login");
  const [username, setName] = useState(""),
    [password, setPassword] = useState("");
  const [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [err, error] = useState("");
  const newUser = mode === "start" || mode === "protect";
  function switchMode(next) {
    setMode(next);
    setCode("");
    setPassword("");
    error("");
  }
  async function unlock(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    error("");
    try {
      const credentials = mode === "code" ? { code } : { username, password };
      if (mode === "protect" && legacy) credentials.upgrade = true;
      if (mode === "start") Object.assign(credentials, { data, document: file });
      const result = await api(mode === "code" ? "login" : mode, credentials);
      enter(result);
    } catch (e) {
      error(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        {
          login: "Welcome back",
          start: "Create your profile",
          protect: "Protect your profile",
          code: "Use an access code",
        }[mode]
      }
      close={close}
      locked={busy}
    >
      <form class="stack" onSubmit={unlock}>
        {reason && <p>{reason}</p>}
        <p class="muted">
          {newUser
            ? hosted
              ? "Choose a sign-in for this site. Your profile, documents and drafts are stored encrypted on the server. Use the same sign-in on your phone."
              : "Choose a private sign-in for this installation. Your documents, drafts and applications stay on this computer."
            : mode === "code"
              ? "Use a private code you created in Profile → Access & data on this installation."
              : hosted
                ? "Sign in to the profile you created on this site. Local profiles stay on your computer."
                : "Sign in to your local UpNext profile."}
        </p>
        {!signups && mode === "login" && (
          <p class="hint">
            This site is private.{" "}
            <a
              href="https://github.com/Soham-commits/UpNext"
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: "underline" }}
            >
              Run your own copy
            </a>
          </p>
        )}
        {mode === "code" ? (
          <Field
            label="Access code"
            icon={KeyRound}
            type="password"
            autoComplete="off"
            required
            maxLength={80}
            data-focus
            value={code}
            onValue={setCode}
          />
        ) : (
          <>
            <Field
              label="Username"
              icon={UserRound}
              autoComplete="username"
              required
              minLength={3}
              maxLength={32}
              autoCapitalize="none"
              spellCheck={false}
              data-focus
              value={username}
              onValue={setName}
            />
            <Field
              label="Passphrase"
              icon={LockKeyhole}
              info={newUser ? "12+ characters" : ""}
              autoComplete={newUser ? "new-password" : "current-password"}
              type="password"
              minLength={12}
              maxLength={256}
              required
              value={password}
              onValue={setPassword}
            />
          </>
        )}
        {newUser && (
          <p class="hint">
            Save your passphrase. You can also create a recovery code in Profile → Access & data.
          </p>
        )}
        <ErrorText>{err}</ErrorText>
        <Button arrow type="submit" busy={busy}>
          {mode === "start" ? "Create profile" : mode === "protect" ? "Protect profile" : "Sign in"}
        </Button>
        {legacy && mode === "login" && (
          <button type="button" class="text-link" disabled={busy} onClick={() => switchMode("protect")}>
            Protect my profile from an earlier version
          </button>
        )}
        {initial !== "protect" && (
          <div class="split access-options">
            <button
              type="button"
              disabled={busy}
              class="text-link"
              onClick={() => switchMode(mode === "login" ? "code" : "login")}
            >
              {mode === "login" ? "Use an access code" : "Sign in instead"}
            </button>
            {signups && mode !== "start" && (
              <button type="button" class="text-link" disabled={busy} onClick={() => switchMode("start")}>
                Create a profile
              </button>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}

export function ChangePassphrase({ close, onChanged }) {
  const { user, mutate, saving } = useApp();
  const [code, setUseCode] = useState(false);
  const [proof, setProof] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [err, error] = useState("");
  async function change(event) {
    event.preventDefault();
    if (saving) return;
    if (password !== repeat) return error("Enter the same new passphrase twice.");
    error("");
    const ok = await mutate(async (account) => {
      try {
        await api("password", { password, [code ? "code" : "currentPassword"]: proof });
        return { ...account, hasCode: 0 };
      } catch (e) {
        error(e.message);
        return null;
      }
    }, "Passphrase changed. Other sessions signed out.");
    if (ok) onChanged();
  }
  return (
    <Modal title="Change passphrase" locked={saving} close={close}>
      <form class="stack" onSubmit={change}>
        <p>Changing your passphrase signs out other sessions and cancels your old access code.</p>
        <input hidden type="text" autoComplete="username" value={user.username} readOnly />
        <Field
          key={code ? "code" : "secret"}
          label={code ? "Access code" : "Current passphrase"}
          type="password"
          autoComplete={code ? "off" : "current-password"}
          data-focus
          required
          maxLength={256}
          value={proof}
          onValue={setProof}
        />
        {!!user.hasCode && (
          <button
            type="button"
            class="text-link"
            disabled={saving}
            onClick={() => {
              setUseCode(!code);
              setProof("");
              error("");
            }}
          >
            {code ? "Use current passphrase" : "Use access code instead"}
          </button>
        )}
        <Field
          label="New passphrase"
          type="password"
          info="12+ characters"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={256}
          value={password}
          onValue={setPassword}
        />
        <Field
          label="Confirm new passphrase"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={256}
          value={repeat}
          onValue={setRepeat}
        />
        <ErrorText>{err}</ErrorText>
        <Button type="submit" busy={saving}>
          Save passphrase
        </Button>
      </form>
    </Modal>
  );
}
