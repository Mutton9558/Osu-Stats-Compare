import { NextResponse } from "next/server";
import { getCachedToken, setCachedToken } from "@/lib/accessTokenCache";
import { getAuthToken } from "@/lib/getAuth";

const USERNAME_REGEX = /^[A-Za-z0-9_\-\[\] ]{1,32}$/;

async function getToken() {
  const cached = getCachedToken();
  const nowInSecs = Math.floor(Date.now() / 1000);

  // Refresh 30 seconds early to avoid boundary races
  if (!cached || !cached.token || nowInSecs >= cached.expiresAt - 30) {
    const authTokenQuery = await getAuthToken();
    const tokenExpiry = nowInSecs + Number(authTokenQuery.expires_in || 3600);
    setCachedToken(authTokenQuery.access_token, tokenExpiry);
    return authTokenQuery.access_token;
  }

  return cached.token;
}

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawUser = typeof body?.user === "string" ? body.user.trim() : "";
  if (!USERNAME_REGEX.test(rawUser)) {
    return NextResponse.json({ error: "Invalid username" }, { status: 400 });
  }

  try {
    const token = await getToken();
    const encodedUser = encodeURIComponent(rawUser);

    const userResponse = await fetch(
      `https://osu.ppy.sh/api/v2/users/@${encodedUser}/osu`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    const userData = await userResponse.json();
    return NextResponse.json(userData, { status: userResponse.status });
  } catch (err) {
    console.error("Error fetching osu! user:", err);
    return NextResponse.json(
      { error: "Failed to fetch user data" },
      { status: 500 }
    );
  }
}