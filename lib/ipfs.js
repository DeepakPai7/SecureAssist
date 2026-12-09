/**
 * Uploads the profile JSON to IPFS through our own API route, so the Pinata
 * credential never reaches the browser. See app/api/ipfs/route.js.
 */
export async function uploadProfileToIPFS(profile) {
  const response = await fetch("/api/ipfs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || "IPFS upload failed.");
  }

  if (!payload.ipfsHash) {
    throw new Error("IPFS upload did not return a hash.");
  }

  return payload.ipfsHash;
}
