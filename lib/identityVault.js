import { BrowserProvider, Contract } from "ethers";
import { IDENTITY_VAULT_ABI } from "./abi";
import { uploadProfileToIPFS } from "./ipfs";

export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "";

/**
 * Connects to MetaMask and returns an ethers signer for the current account.
 */
export async function connectWallet() {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error(
      "MetaMask was not found. Install the MetaMask extension and reload the page.",
    );
  }

  const provider = new BrowserProvider(window.ethereum, "any");
  await provider.send("eth_requestAccounts", []);
  const signer = await provider.getSigner();
  return { provider, signer };
}

/**
 * Phase 2 flow:
 *   1. Upload the profile JSON to IPFS (Pinata).
 *   2. Store the returned IPFS hash on-chain against the connected wallet.
 *
 * Only the hash goes on-chain; the document stays on IPFS.
 */
export async function saveIdentityToChain(profile) {
  if (!CONTRACT_ADDRESS) {
    throw new Error(
      "No contract address configured. Add NEXT_PUBLIC_CONTRACT_ADDRESS to .env.local after deploying IdentityVault.sol.",
    );
  }

  const ipfsHash = await uploadProfileToIPFS(profile);

  const { signer } = await connectWallet();
  const contract = new Contract(CONTRACT_ADDRESS, IDENTITY_VAULT_ABI, signer);

  const tx = await contract.setIdentityHash(ipfsHash);
  const receipt = await tx.wait();

  return { ipfsHash, txHash: receipt?.hash ?? tx.hash };
}

/**
 * Reads the IPFS hash stored for a wallet address.
 */
export async function getIdentityHash(address) {
  if (!CONTRACT_ADDRESS) {
    throw new Error("No contract address configured.");
  }

  const { provider } = await connectWallet();
  const contract = new Contract(CONTRACT_ADDRESS, IDENTITY_VAULT_ABI, provider);
  return contract.getIdentityHash(address);
}
