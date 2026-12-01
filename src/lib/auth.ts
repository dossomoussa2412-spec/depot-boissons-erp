import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import type { UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import {
  normalizePermissions,
  hasPermission,
  type PermissionKey,
  type UserPermissions,
} from "./permissions";

const COOKIE_NAME = "depot_abidjan_session";

function getAuthSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "dev-only-fallback-secret-depot-boissons-abidjan-2026";
  return new TextEncoder().encode(secret);
}

export interface SessionUser {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  permissions: UserPermissions;
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getAuthSecret());
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = await createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getAuthSecret());
    const userId = payload.sub;
    if (!userId || typeof userId !== "string") return null;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        permissions: true,
      },
    });

    if (!user || !user.isActive) {
      return null;
    }

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      permissions: normalizePermissions(user.permissions),
    };
  } catch {
    return null;
  }
}

/**
 * Pour les pages Server Components : redirige vers /login si non connecté,
 * ou vers / si la permission est manquante.
 */
export async function requirePageSession(
  requiredPermission?: PermissionKey
): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  if (requiredPermission && !hasPermission(user.permissions, requiredPermission)) {
    redirect("/?error=acces_refuse");
  }
  return user;
}

/**
 * Pour les API Route Handlers : vérifie l'authentification et la permission côté serveur.
 */
export async function requireApiSession(
  requiredPermission?: PermissionKey
): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; status: number; error: string }
> {
  const user = await getSessionUser();
  if (!user) {
    return { ok: false, status: 401, error: "Session expirée ou non authentifiée." };
  }
  if (requiredPermission && !hasPermission(user.permissions, requiredPermission)) {
    return {
      ok: false,
      status: 403,
      error: "Accès refusé : vous n'avez pas la permission requise pour cette action.",
    };
  }
  return { ok: true, user };
}
