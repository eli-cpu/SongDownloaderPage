import { createHash, timingSafeEqual } from "node:crypto";

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

// Hashing gives equal-length buffers, which timingSafeEqual requires.
const digest = (value) => createHash("sha256").update(value).digest();

/**
 * HTTP Basic auth for the whole app. Enabled only when a password is set.
 * The browser shows its own login prompt and reuses the credentials for
 * API calls, so the frontend needs no changes.
 */
export function basicAuth({ username, password }) {
  if (!password) return (_req, _res, next) => next();

  const expected = digest(`${username}:${password}`);

  return (req, res, next) => {
    // The container healthcheck calls this from inside the container.
    if (req.path === "/api/health" && LOOPBACK.has(req.socket.remoteAddress)) {
      return next();
    }

    const [scheme, encoded] = (req.headers.authorization || "").split(" ");
    if (scheme?.toLowerCase() === "basic" && encoded) {
      const supplied = Buffer.from(encoded, "base64").toString("utf8");
      if (timingSafeEqual(digest(supplied), expected)) return next();
    }

    res.set("WWW-Authenticate", 'Basic realm="Music Grabber", charset="UTF-8"');
    res.status(401).json({ error: "Authentication required." });
  };
}
