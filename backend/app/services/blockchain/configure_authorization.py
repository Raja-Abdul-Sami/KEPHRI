from uuid import UUID
import json
import sys
from pathlib import Path

from web3 import Web3

# Make the backend package importable when this script runs directly.
BASE_DIR = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(BASE_DIR / "backend"))

from app.core.config import settings


def main():
    w3 = Web3(Web3.HTTPProvider(settings.BLOCKCHAIN_RPC_URL))

    if not w3.is_connected():
        raise RuntimeError("Cannot connect to the blockchain RPC.")

    if w3.eth.chain_id != settings.BLOCKCHAIN_CHAIN_ID:
        raise RuntimeError("Connected to an unexpected blockchain network.")

    artifact_path = (
        BASE_DIR
        / "blockchain"
        / "artifacts"
        / "contracts"
        / "KephriRegistry.sol"
        / "KephriRegistry.json"
    )

    with artifact_path.open("r", encoding="utf-8") as file:
        artifact = json.load(file)

    owner = Web3.to_checksum_address(settings.BLOCKCHAIN_OWNER_ADDRESS)
    registrar = Web3.to_checksum_address(settings.BLOCKCHAIN_REGISTRAR_ADDRESS)
    revoker = Web3.to_checksum_address(settings.BLOCKCHAIN_REVOKER_ADDRESS)
    contract_address = Web3.to_checksum_address(settings.CONTRACT_ADDRESS)

    contract = w3.eth.contract(
        address=contract_address,
        abi=artifact["abi"],
    )

    actual_owner = contract.functions.owner().call()

    if actual_owner.lower() != owner.lower():
        raise RuntimeError(
            f"Owner mismatch. Contract owner: {actual_owner}"
        )

    # Demonstration organization UUID:
    # 529e7e3b-b58d-45be-8115-a60298add5e2
    organization_id = UUID(
        "529e7e3b-b58d-45be-8115-a60298add5e2"
    ).bytes.rjust(32, b"\x00")

    print("Connected to chain:", w3.eth.chain_id)
    print("Contract:", contract_address)
    print("Verified owner:", actual_owner)
    print("Organization ID:", organization_id.hex())

    print("\nAuthorizing registrar...")
    tx1 = contract.functions.setRegistrarAuthorization(
        organization_id, registrar, True
    ).transact({"from": owner})

    receipt1 = w3.eth.wait_for_transaction_receipt(tx1)

    if receipt1.status != 1:
        raise RuntimeError("Registrar authorization transaction failed.")

    print("Registrar authorization transaction:", tx1.hex())

    print("\nAuthorizing revoker...")
    tx2 = contract.functions.setRevokerAuthorization(
        organization_id, revoker, True
    ).transact({"from": owner})

    receipt2 = w3.eth.wait_for_transaction_receipt(tx2)

    if receipt2.status != 1:
        raise RuntimeError("Revoker authorization transaction failed.")

    print("Revoker authorization transaction:", tx2.hex())

    registrar_ok = contract.functions.authorizedRegistrars(
        organization_id, registrar
    ).call()

    revoker_ok = contract.functions.authorizedRevokers(
        organization_id, revoker
    ).call()

    print("\n===== AUTHORIZATION VERIFICATION =====")
    print("Registrar authorized:", registrar_ok)
    print("Revoker authorized:", revoker_ok)

    if not registrar_ok or not revoker_ok:
        raise RuntimeError("Permission verification failed.")

    print("\nOrganization blockchain authorization completed.")


if __name__ == "__main__":
    main()
