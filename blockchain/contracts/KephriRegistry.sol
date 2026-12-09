
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

contract KephriRegistry {
    address public owner;

    struct Document {
        bytes32 documentHash;
        bytes32 organizationId;
        address issuer;
        uint256 registeredAt;
        bool revoked;
    }

    mapping(bytes32 => Document) private documents;

    // Permissions are scoped to individual organizations.
    mapping(bytes32 => mapping(address => bool))
        public authorizedRegistrars;

    mapping(bytes32 => mapping(address => bool))
        public authorizedRevokers;

    event OrganizationRegistrarAuthorizationChanged(
        bytes32 indexed organizationId,
        address indexed registrar,
        bool authorized
    );

    event OrganizationRevokerAuthorizationChanged(
        bytes32 indexed organizationId,
        address indexed revoker,
        bool authorized
    );

    event DocumentRegistered(
        bytes32 indexed documentId,
        bytes32 indexed organizationId,
        bytes32 documentHash,
        address indexed issuer,
        uint256 registeredAt
    );

    event DocumentRevoked(
        bytes32 indexed documentId,
        bytes32 indexed organizationId,
        address indexed revokedBy,
        uint256 revokedAt
    );

    modifier onlyOwner() {
        require(
            msg.sender == owner,
            "Only owner can perform this action"
        );
        _;
    }

    modifier onlyAuthorizedRegistrar(bytes32 organizationId) {
        require(
            msg.sender == owner ||
            authorizedRegistrars[organizationId][msg.sender],
            "Not an authorized registrar"
        );
        _;
    }

    modifier onlyAuthorizedRevoker(bytes32 organizationId) {
        require(
            msg.sender == owner ||
            authorizedRevokers[organizationId][msg.sender],
            "Not an authorized revoker"
        );
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function setRegistrarAuthorization(
        bytes32 organizationId,
        address registrar,
        bool authorized
    ) external onlyOwner {
        require(
            organizationId != bytes32(0),
            "Invalid organization ID"
        );
        require(registrar != address(0), "Invalid registrar address");

        authorizedRegistrars[organizationId][registrar] = authorized;

        emit OrganizationRegistrarAuthorizationChanged(
            organizationId,
            registrar,
            authorized
        );
    }

    function setRevokerAuthorization(
        bytes32 organizationId,
        address revoker,
        bool authorized
    ) external onlyOwner {
        require(
            organizationId != bytes32(0),
            "Invalid organization ID"
        );
        require(revoker != address(0), "Invalid revoker address");

        authorizedRevokers[organizationId][revoker] = authorized;

        emit OrganizationRevokerAuthorizationChanged(
            organizationId,
            revoker,
            authorized
        );
    }

    function registerDocument(
        bytes32 documentId,
        bytes32 organizationId,
        bytes32 documentHash
    ) external onlyAuthorizedRegistrar(organizationId) {
        require(documentId != bytes32(0), "Invalid document ID");
        require(organizationId != bytes32(0), "Invalid organization ID");
        require(documentHash != bytes32(0), "Invalid document hash");

        require(
            documents[documentId].registeredAt == 0,
            "Document already registered"
        );

        documents[documentId] = Document({
            documentHash: documentHash,
            organizationId: organizationId,
            issuer: msg.sender,
            registeredAt: block.timestamp,
            revoked: false
        });

        emit DocumentRegistered(
            documentId,
            organizationId,
            documentHash,
            msg.sender,
            block.timestamp
        );
    }

    function verifyDocument(
        bytes32 documentId,
        bytes32 organizationId,
        bytes32 submittedHash
    ) external view returns (bool) {
        Document memory document = documents[documentId];

        if (document.registeredAt == 0) {
            return false;
        }

        if (document.organizationId != organizationId) {
            return false;
        }

        if (document.revoked) {
            return false;
        }

        return document.documentHash == submittedHash;
    }

    function revokeDocument(
        bytes32 documentId,
        bytes32 organizationId
    ) external onlyAuthorizedRevoker(organizationId) {
        Document storage document = documents[documentId];

        require(document.registeredAt != 0, "Document not found");

        require(
            document.organizationId == organizationId,
            "Organization mismatch"
        );

        require(!document.revoked, "Document already revoked");

        document.revoked = true;

        emit DocumentRevoked(
            documentId,
            organizationId,
            msg.sender,
            block.timestamp
        );
    }

    function getDocument(
        bytes32 documentId
    )
        external
        view
        returns (
            bytes32 documentHash,
            bytes32 organizationId,
            address issuer,
            uint256 registeredAt,
            bool revoked
        )
    {
        Document memory document = documents[documentId];

        require(document.registeredAt != 0, "Document not found");

        return (
            document.documentHash,
            document.organizationId,
            document.issuer,
            document.registeredAt,
            document.revoked
        );
    }
}
