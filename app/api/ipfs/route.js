import { NextResponse } from "next/server";

const PINATA_PIN_JSON_URL = "https://api.pinata.cloud/pinning/pinJSONToIPFS";
const MAX_BODY_BYTES = 32 * 1024;

/**
 * Phase 2 data layer: sends the profile to Pinata and returns the IPFS hash.
 * The Pinata JWT is read from the server-only PINATA_JWT env var.
 */
export async function POST(request) {
  const jwt = process.env.PINATA_JWT;

  if (!jwt) {
    return NextResponse.json(
      {
        error:
          "Pinata is not configured. Add PINATA_JWT to .env.local and restart the dev server.",
      },
      { status: 500 },
    );
  }

  let profile;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Profile payload is too large." }, { status: 413 });
    }
    profile = JSON.parse(raw);

    if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
      return NextResponse.json({ error: "Profile must be a JSON object." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const pinataResponse = await fetch(PINATA_PIN_JSON_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${jwt}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      pinataContent: profile,
      pinataMetadata: {
        name: `identity-vault-${Date.now()}.json`,
      },
    }),
  });

  const data = await pinataResponse.json().catch(() => ({}));

  if (!pinataResponse.ok || !data.IpfsHash) {
    return NextResponse.json(
      {
        error:
          data?.error?.details ||
          data?.error?.reason ||
          "Pinata rejected the upload. Check your JWT and account limits.",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ipfsHash: data.IpfsHash });
}
