// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IdentityVault
 * @notice Stores a pointer (IPFS hash) to a user's encrypted identity document.
 *         The document itself never goes on-chain.
 * @dev Each wallet can only write its own hash. Any wallet can read any hash.
 */
contract IdentityVault {
    mapping(address => string) private identityHashes;

    event IdentityHashUpdated(address indexed user, string ipfsHash);

    /**
     * @notice Store the IPFS hash for the caller's identity document.
     * @param _hash CID returned by IPFS / Pinata.
     */
    function setIdentityHash(string memory _hash) external {
        require(bytes(_hash).length > 0, "IdentityVault: empty hash");
        identityHashes[msg.sender] = _hash;
        emit IdentityHashUpdated(msg.sender, _hash);
    }

    /**
     * @notice Read the IPFS hash stored for a wallet.
     * @param _user Wallet address to look up.
     */
    function getIdentityHash(address _user) external view returns (string memory) {
        return identityHashes[_user];
    }
}
