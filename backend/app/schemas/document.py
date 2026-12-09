
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):
    id: UUID
    organization_id: UUID
    issuer_id: UUID

    title: str
    original_filename: str
    mime_type: str
    file_size_bytes: int
    sha256_hash: str

    status: str

    blockchain_chain_id: int | None
    blockchain_tx_hash: str | None
    blockchain_contract_address: str | None
    blockchain_block_number: int | None

    registered_at: datetime

    revoked_at: datetime | None
    revoked_by: UUID | None
    revocation_reason: str | None

    model_config = ConfigDict(from_attributes=True)


class DocumentListResponse(BaseModel):
    items: list[DocumentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
