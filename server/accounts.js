import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Problem } from "./sources.js";

const derive = promisify(scrypt);
const params = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const dummy = randomBytes(32);
const nameOf = (value) => (typeof value === "string" ? value.trim().toLowerCase() : "");
const validName = (name) => /^[a-z0-9][a-z0-9_.-]{2,31}$/.test(name);
const validSecret = (value) =>
  typeof value === "string" && value.trim().length >= 12 && value.length <= 256;

export async function createIdentity({ username, password }) {
  const name = nameOf(username);
  if (!validName(name))
    throw new Problem(
      "Choose 3–32 letters, numbers, dots, underscores or hyphens. Start with a letter or number.",
    );
  if (!validSecret(password)) throw new Problem("Use a passphrase of 12 to 256 characters.");
  const salt = randomBytes(16);
  return { name, salt, digest: await derive(password, salt, 32, params) };
}

async function verify(store, username, password) {
  const name = nameOf(username);
  const row = validName(name) && store.identity(name);
  // Run the same work for a missing account as for a wrong passphrase.
  const digest = await derive(validSecret(password) ? password : "", row?.salt || dummy, 32, params);
  if (!timingSafeEqual(digest, row?.digest || dummy) || !row) return null;
  // The password or owner may have changed while the hash was being computed.
  const fresh = store.identity(name);
  return fresh?.owner === row.owner && timingSafeEqual(fresh.digest, digest) ? row.owner : null;
}

export async function authenticate(store, { username, password }) {
  const owner = await verify(store, username, password);
  if (!owner) throw new Problem("Check your username and passphrase on this installation.", 401);
  return store.signin(owner);
}

export async function changePassword(store, id, key, { currentPassword, code, password }) {
  const username = store.get(id)?.username;
  if (!username) throw new Problem("Set up a username before changing your passphrase.");
  if (code ? !store.matchesCode(id, code) : (await verify(store, username, currentPassword)) !== id)
    throw new Problem("Check your current passphrase or access code.");
  if (!code && password === currentPassword) throw new Problem("Choose a different passphrase.");
  const identity = await createIdentity({ username, password });
  if (store.user(key) !== id) throw new Problem("Your session ended. Sign in again.", 401);
  if (code && !store.matchesCode(id, code)) throw new Problem("This access code has changed.");
  store.replacePassword(id, identity, key);
}
