import crypto from "crypto";
import { cookies } from "next/headers";
import { SessionUser, UserRole } from "./types";

const SESSION_COOKIE_NAME = "alhunafa_session";
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 jam

interface SignedPayload {
  user: SessionUser;
  exp: number;
}

function getSigningSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) {
    return explicit;
  }

  const supabaseFallback =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseFallback) {
    return crypto
      .createHash("sha256")
      .update(`${supabaseFallback}|alhunafa-session-salt`)
      .digest("hex");
  }

  return "local-dev-ephemeral-session-key-change-me";
}

function signToken(payload: SignedPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken(token: string): SignedPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(data)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const decoded = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as SignedPayload;

    if (!decoded?.user?.idKaryawan || !decoded.exp) return null;
    if (Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const store = await cookies();
  const payload: SignedPayload = {
    user,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  const token = signToken(payload);

  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  const verified = verifyToken(raw);
  return verified ? verified.user : null;
}

export function normalizeRole(rawRole: unknown): UserRole {
  return String(rawRole || "").trim().toLowerCase() === "admin"
    ? "Admin"
    : "Pegawai";
}
