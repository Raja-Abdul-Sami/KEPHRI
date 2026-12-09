
 // SPDX-License-Identifier: MIT
pragma solidity ^0.8.39;

import "../contracts/KephriRegistry.sol";

contract RegistryActor {
    function register(
        KephriRegistry registry,
        bytes32 documentId,
        bytes32 organizationId,
        bytes32 documentHash
    ) external {
        registry.registerDocument(
            documentId,
            organizationId,
            documentHash
        );
    }

    function revoke(
        KephriRegistry registry,
        bytes32 documentId,
        bytes32 organizationId
    ) external {
        registry.revokeDocument(documentId, organizationId);
    }
}

contract KephriRegistryTest {
    KephriRegistry private registry;

    RegistryActor private registrar;
    RegistryActor private revoker;
    RegistryActor private unauthorizedUser;

    bytes32 private constant ORG_A = bytes32(uint256(1));
    bytes32 private constant ORG_B = bytes32(uint256(2));

    bytes32 private constant DOC_A = bytes32(uint256(101));
    bytes32 private constant DOC_B = bytes32(uint256(102));

    bytes32 private constant HASH_A = bytes32(uint256(201));
    bytes32 private constant HASH_TAMPERED = bytes32(uint256(202));

    function setUp() public {
        registry = new KephriRegistry();

        registrar = new RegistryActor();
        revoker = new RegistryActor();
        unauthorizedUser = new RegistryActor();

        registry.setRegistrarAuthorization(
            ORG_A,
            address(registrar),
            true
        );

        registry.setRevokerAuthorization(
            ORG_A,
            address(revoker),
            true
        );
    }

    function testOwnerIsContractDeployer() public view {
        require(
            registry.owner() == address(this),
            "Incorrect contract owner"
        );
    }

    function testAuthorizedRegistrarCanRegister() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        (
            bytes32 storedHash,
            bytes32 storedOrganization,
            address issuer,
            uint256 registeredAt,
            bool revoked
        ) = registry.getDocument(DOC_A);

        require(storedHash == HASH_A, "Incorrect stored hash");
        require(storedOrganization == ORG_A, "Incorrect organization");
        require(issuer == address(registrar), "Incorrect issuer");
        require(registeredAt > 0, "Registration timestamp missing");
        require(!revoked, "Document unexpectedly revoked");
    }

    function testUnauthorizedRegistrarCannotRegister() public {
        (bool success, ) = address(unauthorizedUser).call(
            abi.encodeWithSelector(
                RegistryActor.register.selector,
                registry,
                DOC_A,
                ORG_A,
                HASH_A
            )
        );

        require(!success, "Unauthorized registration succeeded");
    }

    function testRegistrarCannotRegisterForAnotherOrganization() public {
        (bool success, ) = address(registrar).call(
            abi.encodeWithSelector(
                RegistryActor.register.selector,
                registry,
                DOC_A,
                ORG_B,
                HASH_A
            )
        );

        require(!success, "Cross-organization registration succeeded");
    }

    function testCorrectHashVerifies() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        require(
            registry.verifyDocument(DOC_A, ORG_A, HASH_A),
            "Correct hash was rejected"
        );
    }

    function testTamperedHashIsRejected() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        require(
            !registry.verifyDocument(DOC_A, ORG_A, HASH_TAMPERED),
            "Tampered hash was accepted"
        );
    }

    function testWrongOrganizationIsRejected() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        require(
            !registry.verifyDocument(DOC_A, ORG_B, HASH_A),
            "Wrong organization was accepted"
        );
    }

    function testUnauthorizedUserCannotRevoke() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        (bool success, ) = address(unauthorizedUser).call(
            abi.encodeWithSelector(
                RegistryActor.revoke.selector,
                registry,
                DOC_A,
                ORG_A
            )
        );

        require(!success, "Unauthorized revocation succeeded");
    }

    function testAuthorizedRevokerCanRevoke() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        revoker.revoke(registry, DOC_A, ORG_A);

        (
            ,
            ,
            ,
            ,
            bool revoked
        ) = registry.getDocument(DOC_A);

        require(revoked, "Document was not revoked");
    }

    function testRevokedDocumentCannotVerify() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        revoker.revoke(registry, DOC_A, ORG_A);

        require(
            !registry.verifyDocument(DOC_A, ORG_A, HASH_A),
            "Revoked document was verified"
        );
    }

    function testDuplicateRegistrationIsRejected() public {
        registrar.register(registry, DOC_A, ORG_A, HASH_A);

        (bool success, ) = address(registrar).call(
            abi.encodeWithSelector(
                RegistryActor.register.selector,
                registry,
                DOC_A,
                ORG_A,
                HASH_TAMPERED
            )
        );

        require(!success, "Duplicate registration succeeded");
    }

    function testOwnerCanManageOrganizationPermissions() public {
        registry.setRegistrarAuthorization(
            ORG_B,
            address(registrar),
            true
        );

        require(
            registry.authorizedRegistrars(ORG_B, address(registrar)),
            "Registrar authorization was not stored"
        );
    }
}
