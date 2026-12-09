export const IDENTITY_VAULT_ABI = [
  "function setIdentityHash(string memory _hash) external",
  "function getIdentityHash(address _user) external view returns (string memory)",
  "event IdentityHashUpdated(address indexed user, string ipfsHash)",
];
