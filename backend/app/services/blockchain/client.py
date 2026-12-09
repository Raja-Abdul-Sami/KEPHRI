
import json
from pathlib import Path
from uuid import UUID

from web3 import Web3
from web3.contract import Contract

from app.core.config import settings


BASE_DIR = Path(__file__).resolve().parents[4]

ABI_PATH = (
    Path(__file__).resolve().parent
    / "abi"
    / "KephriRegistry.json"
)


class BlockchainError(Exception):
    """Raised when a blockchain operation cannot be completed."""


class KephriBlockchainClient:
    def __init__(self):
        self.w3 = Web3(
            Web3.HTTPProvider(
                settings.BLOCKCHAIN_RPC_URL,
                request_kwargs={"timeout": 10},
            )
        )

        if not self.w3.is_connected():
            raise BlockchainError("Blockchain RPC connection failed.")

        if self.w3.eth.chain_id != settings.BLOCKCHAIN_CHAIN_ID:
            raise BlockchainError("Unexpected blockchain network.")

        if not settings.CONTRACT_ADDRESS:
            raise BlockchainError("Contract address is not configured.")

        if not ABI_PATH.exists():
            raise BlockchainError("Contract ABI file is missing.")

        with ABI_PATH.open("r", encoding="utf-8") as file:
            abi = json.load(file)

        contract_address = Web3.to_checksum_address(
            settings.CONTRACT_ADDRESS
        )

        self.contract: Contract = self.w3.eth.contract(
            address=contract_address,
            abi=abi,
        )

        if not self.w3.eth.get_code(contract_address):
            raise BlockchainError("No contract deployed at configured address.")

    @staticmethod
    def uuid_to_bytes32(value: UUID) -> bytes:
        """Convert a UUID to the project's consistent bytes32 representation."""
        return value.bytes.rjust(32, b"\x00")

    @staticmethod
    def hash_to_bytes32(value: str) -> bytes:
        """Convert a 64-character SHA-256 hex digest into bytes32."""
        normalized = value.lower().removeprefix("0x")

        if len(normalized) != 64:
            raise ValueError("SHA-256 hash must contain exactly 64 hex characters.")

        try:
            return bytes.fromhex(normalized)
        except ValueError as exc:
            raise ValueError("Invalid SHA-256 hexadecimal hash.") from exc

    def get_owner(self) -> str:
        return self.contract.functions.owner().call()

    def is_registrar_authorized(
        self,
        organization_id: UUID,
        registrar: str,
    ) -> bool:
        org_bytes = self.uuid_to_bytes32(organization_id)
        registrar = Web3.to_checksum_address(registrar)

        return self.contract.functions.authorizedRegistrars(
            org_bytes,
            registrar,
        ).call()

    def is_revoker_authorized(
        self,
        organization_id: UUID,
        revoker: str,
    ) -> bool:
        org_bytes = self.uuid_to_bytes32(organization_id)
        revoker = Web3.to_checksum_address(revoker)

        return self.contract.functions.authorizedRevokers(
            org_bytes,
            revoker,
        ).call()

    def get_document(self, document_id: UUID):
        document_bytes = self.uuid_to_bytes32(document_id)

        return self.contract.functions.getDocument(
            document_bytes
        ).call()

    def verify_document(
        self,
        document_id: UUID,
        organization_id: UUID,
        sha256_hash: str,
    ) -> bool:
        document_bytes = self.uuid_to_bytes32(document_id)
        organization_bytes = self.uuid_to_bytes32(organization_id)
        hash_bytes = self.hash_to_bytes32(sha256_hash)

        return self.contract.functions.verifyDocument(
            document_bytes,
            organization_bytes,
            hash_bytes,
        ).call()

    def register_document(
        self,
        document_id: UUID,
        organization_id: UUID,
        sha256_hash: str,
        registrar_address: str,
    ):
        document_bytes = self.uuid_to_bytes32(document_id)
        organization_bytes = self.uuid_to_bytes32(organization_id)
        hash_bytes = self.hash_to_bytes32(sha256_hash)

        registrar_address = Web3.to_checksum_address(
            registrar_address
        )

        transaction_hash = (
            self.contract.functions.registerDocument(
                document_bytes,
                organization_bytes,
                hash_bytes,
            ).transact({
                "from": registrar_address,
            })
        )

        return self.w3.eth.wait_for_transaction_receipt(
            transaction_hash,
            timeout=120,
        )

    def revoke_document(
        self,
        document_id: UUID,
        organization_id: UUID,
        revoker_address: str,
    ):
        document_bytes = self.uuid_to_bytes32(document_id)
        organization_bytes = self.uuid_to_bytes32(organization_id)

        revoker_address = Web3.to_checksum_address(
            revoker_address
        )

        transaction_hash = (
            self.contract.functions.revokeDocument(
                document_bytes,
                organization_bytes,
            ).transact({
                "from": revoker_address,
            })
        )

        return self.w3.eth.wait_for_transaction_receipt(
            transaction_hash,
            timeout=120,
        )