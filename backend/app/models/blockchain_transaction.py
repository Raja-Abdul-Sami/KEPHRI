
import uuid

from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    ForeignKey,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import UUID

from app.db.session import Base


class BlockchainTransaction(Base):
    __tablename__ = "blockchain_transactions"

    id = Column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("documents.id", ondelete="RESTRICT"),
        nullable=False,
    )

    transaction_type = Column(String(20), nullable=False)

    chain_id = Column(BigInteger, nullable=False)
    transaction_hash = Column(String(66), unique=True, nullable=True)
    contract_address = Column(String(42), nullable=False)
    block_number = Column(BigInteger, nullable=True)

    transaction_status = Column(
        String(20),
        nullable=False,
        server_default="PENDING",
    )

    error_message = Column(Text, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    confirmed_at = Column(DateTime(timezone=True), nullable=True)
