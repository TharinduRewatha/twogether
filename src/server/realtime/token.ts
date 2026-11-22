import { SignJWT, jwtVerify } from "jose";

const AUD = "twogether-socket";
const key = () => {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(`${secret}:socket`);
};

/** Short-lived token the browser uses to authenticate its Socket.IO connection. */
export async function signSocketToken(userId: string) {
  return new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setAudience(AUD).setIssuedAt().setExpirationTime("2h").sign(key());
}

export async function verifySocketToken(token: string): Promise<string> {
  const { payload } = await jwtVerify(token, key(), { audience: AUD, algorithms: ["HS256"] });
  if (!payload.sub || !/^[a-f0-9]{24}$/.test(payload.sub)) throw new Error("bad token");
  return payload.sub;
}
