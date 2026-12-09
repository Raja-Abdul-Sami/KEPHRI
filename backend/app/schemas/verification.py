
from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class VerificationHistoryItem(BaseModel):
    id: int
    document_id: UUID
    verified_by: UUID | None

    submitted_hash: str
    verification_result: str
    verification_source: str

    details: dict[str, Any]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class VerificationHistoryResponse(BaseModel):
    items: list[VerificationHistoryItem]
    total: int
    page: int
    page_size: int
    total_pages: int
