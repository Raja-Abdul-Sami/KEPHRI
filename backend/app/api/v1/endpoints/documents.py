from web3.exceptions import ContractLogicError
from uuid import UUID
from fastapi import Request
from sqlalchemy import select, func
from app.models.verification_log import VerificationLog
import hashlib
import re
import uuid
from pathlib import Path

from app.models.blockchain_transaction import BlockchainTransaction
from app.services.blockchain.client import (
    KephriBlockchainClient,
    BlockchainError,
)

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.schemas.verification import VerificationHistoryResponse
from app.schemas.document import (
    DocumentListResponse,
    DocumentResponse,
)
from app.core.config import BASE_DIR, settings
from app.core.dependencies import get_current_user, require_roles
from app.db.session import get_db
from app.models.document import Document
from app.models.user import User


router = APIRouter(prefix="/documents", tags=["Documents"])

CHUNK_SIZE = 1024 * 1024  # 1 MB



@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_document(
    title: str = Form(...),
    file: UploadFile = File(...),
    current_user: User = Depends(
        require_roles("system_admin", "org_admin", "issuer")
    ),
    db: Session = Depends(get_db),
):
    if current_user.organization_id is None:
        raise HTTPException(
            status_code=400,
            detail="Your account is not assigned to an organization.",
        )

    title = title.strip()

    if not title or len(title) > 255:
        raise HTTPException(
            status_code=400,
            detail="Title must contain between 1 and 255 characters.",
        )

    original_filename = (
        (file.filename or "").replace("\\", "/").split("/")[-1]
    )
    original_filename = re.sub(
        r"[\x00-\x1f\x7f]",
        "",
        original_filename,
    ).strip()

    if not original_filename or not original_filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are accepted.",
        )

    original_filename = original_filename[:255]

    storage_dir = Path(settings.DOCUMENT_STORAGE_PATH)

    if not storage_dir.is_absolute():
        storage_dir = BASE_DIR / storage_dir

    storage_dir.mkdir(parents=True, exist_ok=True)

    storage_key = f"{uuid.uuid4().hex}.pdf"
    temporary_path = storage_dir / f".{uuid.uuid4().hex}.part"
    final_path = storage_dir / storage_key

    max_size_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    hasher = hashlib.sha256()
    total_size = 0
    pdf_header = bytearray()
    committed = False

    try:
        # 1. Save the PDF and calculate its SHA-256 fingerprint.
        with temporary_path.open("wb") as destination:
            while True:
                chunk = await file.read(CHUNK_SIZE)

                if not chunk:
                    break

                total_size += len(chunk)

                if total_size > max_size_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=(
                            f"File exceeds the maximum size of "
                            f"{settings.MAX_UPLOAD_SIZE_MB} MB."
                        ),
                    )

                if len(pdf_header) < 1024:
                    pdf_header.extend(
                        chunk[:1024 - len(pdf_header)]
                    )

                hasher.update(chunk)
                destination.write(chunk)

        if total_size == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty.",
            )

        if b"%PDF-" not in pdf_header:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file does not have a valid PDF header.",
            )

        sha256_hash = hasher.hexdigest()

        # 2. Move the PDF to permanent storage.
        temporary_path.replace(final_path)

        # 3. Prepare the PostgreSQL document record.
        document = Document(
            organization_id=current_user.organization_id,
            issuer_id=current_user.id,
            title=title,
            original_filename=original_filename,
            mime_type="application/pdf",
            file_size_bytes=total_size,
            storage_key=storage_key,
            sha256_hash=sha256_hash,
            status="REGISTERED",
        )

        db.add(document)
        db.flush()

        # 4. Create a pending blockchain transaction record.
        blockchain_transaction = BlockchainTransaction(
            document_id=document.id,
            transaction_type="REGISTER",
            chain_id=settings.BLOCKCHAIN_CHAIN_ID,
            contract_address=settings.CONTRACT_ADDRESS,
            transaction_status="PENDING",
        )

        db.add(blockchain_transaction)

        # Persist the document and pending transaction together.
        db.commit()
        committed = True
        db.refresh(document)
        db.refresh(blockchain_transaction)

        # 5. Submit the fingerprint to the blockchain.
        try:
            blockchain = KephriBlockchainClient()

            receipt = blockchain.register_document(
                document_id=document.id,
                organization_id=current_user.organization_id,
                sha256_hash=sha256_hash,
                registrar_address=settings.BLOCKCHAIN_REGISTRAR_ADDRESS,
            )

            if receipt.status != 1:
                raise RuntimeError(
                    "Blockchain registration transaction failed."
                )

        except Exception as exc:
            # 6. Preserve the document and record blockchain failure.
            blockchain_transaction.transaction_status = "FAILED"
            blockchain_transaction.error_message = str(exc)[:4000]

            db.commit()

            raise HTTPException(
                status_code=502,
                detail={
                    "message": (
                        "Document was saved, but blockchain registration failed."
                    ),
                    "document_id": str(document.id),
                    "blockchain_status": "FAILED",
                },
            )

        # 7. Record successful blockchain confirmation.
        transaction_hash = receipt.transactionHash.hex()

        blockchain_transaction.transaction_hash = transaction_hash
        blockchain_transaction.block_number = receipt.blockNumber
        blockchain_transaction.transaction_status = "CONFIRMED"
        blockchain_transaction.confirmed_at = func.now()

        document.blockchain_chain_id = settings.BLOCKCHAIN_CHAIN_ID
        document.blockchain_tx_hash = transaction_hash
        document.blockchain_contract_address = settings.CONTRACT_ADDRESS
        document.blockchain_block_number = receipt.blockNumber

        db.commit()
        db.refresh(document)
        db.refresh(blockchain_transaction)

        return {
            "message": "Document registered successfully on the blockchain.",
            "document": {
                "id": str(document.id),
                "title": document.title,
                "original_filename": document.original_filename,
                "file_size_bytes": document.file_size_bytes,
                "sha256_hash": document.sha256_hash,
                "status": document.status,
                "registered_at": document.registered_at.isoformat(),
                "blockchain": {
                    "chain_id": document.blockchain_chain_id,
                    "transaction_hash": document.blockchain_tx_hash,
                    "contract_address": document.blockchain_contract_address,
                    "block_number": document.blockchain_block_number,
                    "transaction_status": (
                        blockchain_transaction.transaction_status
                    ),
                },
            },
        }

    except IntegrityError as exc:
        db.rollback()

        constraint_name = getattr(
            getattr(exc.orig, "diag", None),
            "constraint_name",
            None,
        )

        if constraint_name == "uq_organization_document_hash":
            raise HTTPException(
                status_code=409,
                detail=(
                    "This document has already been registered "
                    "in your organization."
                ),
            )

        raise HTTPException(
            status_code=500,
            detail="Database integrity error during document registration.",
        )

    finally:
        if not committed:
            temporary_path.unlink(missing_ok=True)
            final_path.unlink(missing_ok=True)

        await file.close()




@router.post("/{document_id}/verify")
async def verify_document(
    document_id: UUID,
    request: Request,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.organization_id is None:
        raise HTTPException(
            status_code=400,
            detail="Your account is not assigned to an organization.",
        )

    original_filename = (
        (file.filename or "").replace("\\", "/").split("/")[-1]
    )

    if not original_filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are accepted.",
        )

    hasher = hashlib.sha256()
    total_size = 0
    pdf_header = bytearray()
    max_size_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    try:
        while True:
            chunk = await file.read(CHUNK_SIZE)

            if not chunk:
                break

            total_size += len(chunk)

            if total_size > max_size_bytes:
                raise HTTPException(
                    status_code=413,
                    detail=(
                        f"File exceeds the maximum size of "
                        f"{settings.MAX_UPLOAD_SIZE_MB} MB."
                    ),
                )

            if len(pdf_header) < 1024:
                pdf_header.extend(chunk[:1024 - len(pdf_header)])

            hasher.update(chunk)

        if total_size == 0:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty.",
            )

        if b"%PDF-" not in pdf_header:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file does not have a valid PDF header.",
            )

        submitted_hash = hasher.hexdigest()

        document = db.scalar(
            select(Document).where(
                Document.id == document_id,
                Document.organization_id == current_user.organization_id,
            )
        )

        blockchain_status = "NOT_CHECKED"
        blockchain_error_type = None
        blockchain_unavailable = False

        if document is None:
            verification_result = "NOT_FOUND"
            api_result = "DOCUMENT_NOT_FOUND"
            message = (
                "No registered document with this ID was found "
                "in your organization."
            )

        elif document.status == "REVOKED":
            verification_result = "REVOKED"
            api_result = "DOCUMENT_REVOKED"
            message = "This document registration has been revoked."

        elif submitted_hash != document.sha256_hash:
            verification_result = "MISMATCH"
            api_result = "INTEGRITY_FAILED"
            message = (
                "The submitted document does not match "
                "the registered fingerprint."
            )

        else:
            try:
                blockchain = KephriBlockchainClient()

                blockchain_verified = blockchain.verify_document(
                    document_id=document.id,
                    organization_id=current_user.organization_id,
                    sha256_hash=submitted_hash,
                )

                if blockchain_verified:
                    verification_result = "MATCH"
                    api_result = "VERIFIED"
                    message = (
                        "Document integrity verified successfully "
                        "against PostgreSQL and the blockchain."
                    )
                    blockchain_status = "VERIFIED"

                else:
                    verification_result = "ERROR"
                    api_result = "BLOCKCHAIN_VERIFICATION_FAILED"
                    message = (
                        "The database fingerprint matches, but "
                        "blockchain verification failed."
                    )
                    blockchain_status = "FAILED"

            except ContractLogicError as exc:
                verification_result = "ERROR"

                if "Document not found" in str(exc):
                    api_result = "BLOCKCHAIN_PROOF_NOT_FOUND"
                    message = (
                        "The document exists in the database, "
                        "but its blockchain proof was not found."
                    )
                    blockchain_status = "PROOF_NOT_FOUND"
                else:
                    api_result = "BLOCKCHAIN_VERIFICATION_FAILED"
                    message = "The smart contract rejected verification."
                    blockchain_status = "FAILED"

                blockchain_error_type = type(exc).__name__

            except Exception as exc:
                verification_result = "ERROR"
                api_result = "BLOCKCHAIN_VERIFICATION_UNAVAILABLE"
                message = (
                    "Blockchain verification is currently unavailable. "
                    "The document could not be independently verified."
                )
                blockchain_status = "UNAVAILABLE"
                blockchain_error_type = type(exc).__name__
                blockchain_unavailable = True

        verification_log = VerificationLog(
            document_id=document.id if document else None,
            organization_id=current_user.organization_id,
            verified_by=current_user.id,
            submitted_hash=submitted_hash,
            verification_result=verification_result,
            verification_source="WEB",
            client_ip=request.client.host if request.client else None,
            details={
                "submitted_filename": original_filename[:255],
                "file_size_bytes": total_size,
                "api_result": api_result,
                "blockchain_status": blockchain_status,
                "blockchain_error_type": blockchain_error_type,
            },
        )

        db.add(verification_log)

        try:
            db.commit()
            db.refresh(verification_log)
        except Exception:
            db.rollback()
            raise

        if blockchain_unavailable:
            raise HTTPException(
                status_code=503,
                detail={
                    "message": message,
                    "verification_result": api_result,
                    "verification_log_id": verification_log.id,
                },
            )

        response = {
            "message": message,
            "verification": {
                "result": api_result,
                "verification_log_id": verification_log.id,
                "submitted_hash": submitted_hash,
                "document_id": str(document.id) if document else None,
                "verified_at": verification_log.created_at.isoformat(),
                "blockchain_status": blockchain_status,
            },
        }

        if document is not None:
            response["verification"]["registered_hash"] = (
                document.sha256_hash
            )

        return response

    finally:
        await file.close()





@router.post("/{document_id}/revoke")
def revoke_document(
    document_id: UUID,
    reason: str = Form(...),
    current_user: User = Depends(
        require_roles("system_admin", "org_admin")
    ),
    db: Session = Depends(get_db),
):
    # Ensure the user belongs to an organization.
    if current_user.organization_id is None:
        raise HTTPException(
            status_code=400,
            detail="Your account is not assigned to an organization.",
        )

    # Validate the revocation reason.
    reason = reason.strip()

    if not reason:
        raise HTTPException(
            status_code=400,
            detail="A revocation reason is required.",
        )

    if len(reason) > 2000:
        raise HTTPException(
            status_code=400,
            detail="The revocation reason cannot exceed 2000 characters.",
        )

    # Find and lock the document within the user's organization.
    document = db.scalar(
        select(Document)
        .where(
            Document.id == document_id,
            Document.organization_id == current_user.organization_id,
        )
        .with_for_update()
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found in your organization.",
        )

    if document.status == "REVOKED":
        raise HTTPException(
            status_code=409,
            detail="Document has already been revoked.",
        )

    # Create a blockchain transaction record.
    blockchain_transaction = BlockchainTransaction(
        document_id=document.id,
        transaction_type="REVOKE",
        chain_id=settings.BLOCKCHAIN_CHAIN_ID,
        contract_address=settings.CONTRACT_ADDRESS,
        transaction_status="PENDING",
    )

    db.add(blockchain_transaction)

    try:
        db.flush()

        # Submit revocation to the smart contract.
        client = KephriBlockchainClient()

        receipt = client.revoke_document(
            document_id=document.id,
            organization_id=current_user.organization_id,
            revoker_address=settings.BLOCKCHAIN_REVOKER_ADDRESS,
        )

        # Ensure the blockchain transaction actually succeeded.
        if int(receipt["status"]) != 1:
            raise RuntimeError(
                "Blockchain transaction was not successful."
            )

    except Exception as exc:
        # Preserve the failed blockchain transaction in PostgreSQL.
        blockchain_transaction.transaction_status = "FAILED"
        blockchain_transaction.error_message = (
            f"{type(exc).__name__}: {str(exc)}"
        )[:2000]

        try:
            db.commit()
        except Exception:
            db.rollback()
            raise HTTPException(
                status_code=500,
                detail="Blockchain failed and transaction logging also failed.",
            )

        raise HTTPException(
            status_code=502,
            detail=(
                "Blockchain revocation failed. "
                "The document remains registered in PostgreSQL."
            ),
        )

    # Blockchain succeeded. Record its receipt.
    blockchain_transaction.transaction_hash = (
        receipt["transactionHash"].hex()
    )
    blockchain_transaction.block_number = int(
        receipt["blockNumber"]
    )
    blockchain_transaction.transaction_status = "CONFIRMED"
    blockchain_transaction.confirmed_at = func.now()

    # Update the PostgreSQL document lifecycle.
    document.status = "REVOKED"
    document.revoked_at = func.now()
    document.revoked_by = current_user.id
    document.revocation_reason = reason

    try:
        db.commit()
        db.refresh(document)
        db.refresh(blockchain_transaction)

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=(
                "Blockchain revocation succeeded, but PostgreSQL "
                "could not finalize the record. Reconciliation is required."
            ),
        )

    return {
        "message": (
            "Document revoked successfully on PostgreSQL and blockchain."
        ),
        "document": {
            "id": str(document.id),
            "status": document.status,
            "revoked_at": document.revoked_at.isoformat(),
            "revoked_by": str(document.revoked_by),
            "revocation_reason": document.revocation_reason,
        },
        "blockchain": {
            "status": blockchain_transaction.transaction_status,
            "transaction_hash": blockchain_transaction.transaction_hash,
            "block_number": blockchain_transaction.block_number,
            "chain_id": blockchain_transaction.chain_id,
            "contract_address": blockchain_transaction.contract_address,
        },
    }



@router.get("/", response_model=DocumentListResponse)
def list_documents(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=255),
    document_status: str | None = Query(
        default=None,
        pattern="^(REGISTERED|REVOKED)$",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Ensure the authenticated user belongs to an organization.
    if current_user.organization_id is None:
        raise HTTPException(
            status_code=400,
            detail="Your account is not assigned to an organization.",
        )

    # Every query is restricted to the user's organization.
    filters = [
        Document.organization_id == current_user.organization_id
    ]

    # Search by document title or original filename.
    if search is not None:
        search_term = search.strip()

        if search_term:
            search_pattern = f"%{search_term}%"

            filters.append(
                Document.title.ilike(search_pattern)
                | Document.original_filename.ilike(search_pattern)
            )

    # Apply document status filtering.
    if document_status is not None:
        filters.append(Document.status == document_status)

    # Calculate the total number of matching documents.
    total = db.scalar(
        select(func.count())
        .select_from(Document)
        .where(*filters)
    ) or 0

    # Calculate pagination offset.
    offset = (page - 1) * page_size

    # Retrieve the requested page of documents.
    documents = db.scalars(
        select(Document)
        .where(*filters)
        .order_by(Document.registered_at.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    # Calculate total pages.
    total_pages = (
        (total + page_size - 1) // page_size
        if total > 0
        else 0
    )

    return {
        "items": documents,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Ensure the authenticated user belongs to an organization.
    if current_user.organization_id is None:
        raise HTTPException(
            status_code=400,
            detail="Your account is not assigned to an organization.",
        )

    # Retrieve the document only if it belongs to the user's organization.
    document = db.scalar(
        select(Document).where(
            Document.id == document_id,
            Document.organization_id == current_user.organization_id,
        )
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found in your organization.",
        )

    return document



@router.get(
    "/{document_id}/history",
    response_model=VerificationHistoryResponse,
)
def get_document_verification_history(
    document_id: UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Ensure the authenticated user belongs to an organization.
    if current_user.organization_id is None:
        raise HTTPException(
            status_code=400,
            detail="Your account is not assigned to an organization.",
        )

    # Confirm that the document belongs to the current user's organization.
    document_exists = db.scalar(
        select(Document.id).where(
            Document.id == document_id,
            Document.organization_id == current_user.organization_id,
        )
    )

    if document_exists is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found in your organization.",
        )

    # Restrict verification history to this document and organization.
    filters = [
        VerificationLog.document_id == document_id,
        VerificationLog.organization_id == current_user.organization_id,
    ]

    # Count matching verification attempts.
    total = db.scalar(
        select(func.count())
        .select_from(VerificationLog)
        .where(*filters)
    ) or 0

    # Calculate pagination offset.
    offset = (page - 1) * page_size

    # Retrieve newest verification attempts first.
    logs = db.scalars(
        select(VerificationLog)
        .where(*filters)
        .order_by(
            VerificationLog.created_at.desc(),
            VerificationLog.id.desc(),
        )
        .offset(offset)
        .limit(page_size)
    ).all()

    # Calculate total pages.
    total_pages = (
        (total + page_size - 1) // page_size
        if total > 0
        else 0
    )

    return {
        "items": logs,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }
