
import uuid

from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    ForeignKey,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import UUID

from app.db.session import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    organization_id = Column(UUID(as_uuid=True), nullable=False)

    issuer_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    title = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    mime_type = Column(
        String(100),
        nullable=False,
        server_default="application/pdf",
    )

    file_size_bytes = Column(BigInteger, nullable=False)
    storage_key = Column(String(255), nullable=False)
    sha256_hash = Column(String(64), nullable=False)

    status = Column(
        String(20),
        nullable=False,
        server_default="REGISTERED",
    )

    blockchain_chain_id = Column(BigInteger, nullable=True)
    blockchain_tx_hash = Column(String(66), nullable=True)
    blockchain_contract_address = Column(String(42), nullable=True)
    blockchain_block_number = Column(BigInteger, nullable=True)

    registered_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    revoked_at = Column(DateTime(timezone=True), nullable=True)

    revoked_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=True,
    )

    revocation_reason = Column(String, nullable=True)
