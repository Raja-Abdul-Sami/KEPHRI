import argparse
import hashlib
import sys
from datetime import datetime, timezone
from pathlib import Path

from web3.exceptions import ContractLogicError

# Make the backend package importable when launched from project root.
BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_ROOT = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import settings, BASE_DIR
from app.db.session import SessionLocal
from app.models.document import Document
from app.models.blockchain_transaction import BlockchainTransaction
from app.services.blockchain.client import KephriBlockchainClient


def calculate_sha256(file_path: Path) -> str:
    hasher = hashlib.sha256()

    with file_path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            hasher.update(chunk)

    return hasher.hexdigest()


def get_storage_directory() -> Path:
    storage_dir = Path(settings.DOCUMENT_STORAGE_PATH)

    if not storage_dir.is_absolute():
        storage_dir = BASE_DIR / storage_dir

    return storage_dir


def find_registration_event(client, document_id_bytes):
    events = client.contract.events.DocumentRegistered().get_logs(
        from_block=0,
        to_block="latest",
        argument_filters={"documentId": document_id_bytes},
    )

    if not events:
        return None

    return events[-1]


def get_or_create_pending_transaction(db, document):
    pending = (
        db.query(BlockchainTransaction)
        .filter(
            BlockchainTransaction.document_id == document.id,
            BlockchainTransaction.transaction_type == "REGISTER",
            BlockchainTransaction.transaction_status == "PENDING",
        )
        .order_by(BlockchainTransaction.created_at.desc())
        .first()
    )

    if pending:
        return pending

    transaction = BlockchainTransaction(
        document_id=document.id,
        transaction_type="REGISTER",
        chain_id=settings.BLOCKCHAIN_CHAIN_ID,
        contract_address=settings.CONTRACT_ADDRESS,
        transaction_status="PENDING",
    )

    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    return transaction


def process_document(db, client, document, storage_dir, dry_run=True):
    print("\n" + "=" * 75)
    print(f"Document: {document.title}")
    print(f"ID:       {document.id}")
    print(f"Status:   {document.status}")

    if document.status != "REGISTERED":
        print("SKIPPED: Document is not REGISTERED.")
        return

    file_path = storage_dir / document.storage_key

    if not file_path.is_file():
        print(f"SKIPPED: PDF file not found: {file_path}")
        return

    actual_hash = calculate_sha256(file_path)

    if actual_hash.lower() != document.sha256_hash.lower():
        print("SKIPPED: PDF SHA-256 does not match the database.")
        print(f"Database: {document.sha256_hash}")
        print(f"Actual:   {actual_hash}")
        return

    print("PDF SHA-256: MATCH")

    document_id_bytes = client.uuid_to_bytes32(document.id)
    organization_id_bytes = client.uuid_to_bytes32(
        document.organization_id
    )
    expected_hash_bytes = client.hash_to_bytes32(actual_hash)

    # Check whether this document already exists on the current chain.
    try:
        chain_record = client.get_document(document.id)
        exists_on_chain = True
    except ContractLogicError:
        chain_record = None
        exists_on_chain = False

    if exists_on_chain:
        chain_hash = bytes(chain_record[0])
        chain_organization = bytes(chain_record[1])
        chain_revoked = bool(chain_record[4])

        if chain_hash != expected_hash_bytes:
            print("STOPPED: Existing blockchain hash does not match.")
            return

        if chain_organization != organization_id_bytes:
            print("STOPPED: Existing blockchain organization does not match.")
            return

        if chain_revoked:
            print("STOPPED: Blockchain record is revoked but database says REGISTERED.")
            return

        print("Existing blockchain proof: MATCH")

        event = find_registration_event(client, document_id_bytes)

        if dry_run:
            print("DRY RUN: Existing proof is valid.")
            print("DRY RUN: PostgreSQL metadata would be reconciled.")
            return

        if event is None:
            print("STOPPED: Existing proof found, but registration event is missing.")
            return

        event_args = event["args"]

        if (
            bytes(event_args["documentHash"]) != expected_hash_bytes
            or bytes(event_args["organizationId"]) != organization_id_bytes
        ):
            print("STOPPED: Registration event does not match the document.")
            return

        tx_hash = event["transactionHash"].hex()
        block_number = event["blockNumber"]

        transaction = (
            db.query(BlockchainTransaction)
            .filter(
                BlockchainTransaction.transaction_hash == tx_hash
            )
            .first()
        )

        if transaction is None:
            transaction = get_or_create_pending_transaction(db, document)

        transaction.transaction_hash = tx_hash
        transaction.block_number = block_number
        transaction.transaction_status = "CONFIRMED"
        transaction.error_message = None
        transaction.confirmed_at = datetime.now(timezone.utc)

        document.blockchain_chain_id = settings.BLOCKCHAIN_CHAIN_ID
        document.blockchain_tx_hash = tx_hash
        document.blockchain_contract_address = settings.CONTRACT_ADDRESS
        document.blockchain_block_number = block_number

        db.commit()

        print("SUCCESS: Existing proof reconciled with PostgreSQL.")
        print(f"Transaction: {tx_hash}")
        print(f"Block:       {block_number}")
        return

    # A missing proof can only be restored by an authorized registrar.
    authorized = client.is_registrar_authorized(
        document.organization_id,
        settings.BLOCKCHAIN_REGISTRAR_ADDRESS,
    )

    if not authorized:
        print("STOPPED: Registrar is not authorized for this organization.")
        return

    if dry_run:
        print("DRY RUN: PDF and SHA-256 are valid.")
        print("DRY RUN: Registrar authorization confirmed.")
        print("DRY RUN: Would register this document on blockchain.")
        return

    transaction = get_or_create_pending_transaction(db, document)

    try:
        receipt = client.register_document(
            document_id=document.id,
            organization_id=document.organization_id,
            sha256_hash=actual_hash,
            registrar_address=settings.BLOCKCHAIN_REGISTRAR_ADDRESS,
        )

        if int(receipt["status"]) != 1:
            transaction.transaction_status = "FAILED"
            transaction.error_message = "Blockchain transaction receipt status was 0."
            db.commit()
            print("FAILED: Blockchain transaction was not successful.")
            return

        tx_hash = receipt["transactionHash"].hex()
        block_number = receipt["blockNumber"]

        transaction.transaction_hash = tx_hash
        transaction.block_number = block_number
        transaction.transaction_status = "CONFIRMED"
        transaction.error_message = None
        transaction.confirmed_at = datetime.now(timezone.utc)

        document.blockchain_chain_id = settings.BLOCKCHAIN_CHAIN_ID
        document.blockchain_tx_hash = tx_hash
        document.blockchain_contract_address = settings.CONTRACT_ADDRESS
        document.blockchain_block_number = block_number

        db.commit()

        print("SUCCESS: Document registered on the current blockchain.")
        print(f"Transaction: {tx_hash}")
        print(f"Block:       {block_number}")

    except Exception as exc:
        db.rollback()

        print(f"REGISTRATION ERROR: {type(exc).__name__}: {exc}")

        # Preserve the pending transaction as FAILED if it still exists.
        failed_transaction = (
            db.query(BlockchainTransaction)
            .filter(BlockchainTransaction.id == transaction.id)
            .first()
        )

        if failed_transaction:
            failed_transaction.transaction_status = "FAILED"
            failed_transaction.error_message = str(exc)[:4000]
            db.commit()


def main():
    parser = argparse.ArgumentParser(
        description="KEPHRI blockchain registration recovery"
    )
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Perform actual blockchain registrations and database updates.",
    )
    args = parser.parse_args()

    dry_run = not args.execute
    print("KEPHRI BLOCKCHAIN REGISTRATION RECOVERY")
    print(f"MODE: {'LIVE EXECUTION' if not dry_run else 'DRY RUN (NO CHANGES)'}")
    print("=" * 75)
    print(f"RPC:       {settings.BLOCKCHAIN_RPC_URL}")
    print(f"Chain ID:  {settings.BLOCKCHAIN_CHAIN_ID}")
    print(f"Contract:  {settings.CONTRACT_ADDRESS}")

    client = KephriBlockchainClient()
    storage_dir = get_storage_directory()

    print(f"Storage:   {storage_dir}")

    if not storage_dir.is_dir():
        raise FileNotFoundError(
            f"Document storage directory does not exist: {storage_dir}"
        )

    db = SessionLocal()

    try:
        documents = (
            db.query(Document)
            .filter(Document.status == "REGISTERED")
            .order_by(Document.registered_at.asc())
            .all()
        )

        print(f"\nREGISTERED documents found: {len(documents)}")

        for document in documents:
            try:
                process_document(db, client, document, storage_dir, dry_run)
            except Exception as exc:
                db.rollback()
                print(
                    f"\nUNEXPECTED ERROR for {document.id}: "
                    f"{type(exc).__name__}: {exc}"
                )

        print("\n" + "=" * 75)
        print("RECOVERY SCRIPT FINISHED")
        print("Run the database and blockchain verification checks afterward.")

    finally:
        db.close()


if __name__ == "__main__":
    main()

