
from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    ForeignKey,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import UUID, INET, JSONB

from app.db.session import Base


class VerificationLog(Base):
    __tablename__ = "verification_logs"

    id = Column(
        BigInteger,
        primary_key=True,
        autoincrement=True,
    )

    document_id = Column(
        UUID(as_uuid=True),
        ForeignKey("documents.id", ondelete="SET NULL"),
        nullable=True,
    )

    organization_id = Column(UUID(as_uuid=True), nullable=True)

    verified_by = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    submitted_hash = Column(String(64), nullable=False)

    verification_result = Column(String(20), nullable=False)

    verification_source = Column(
        String(30),
        nullable=False,
        server_default="WEB",
    )

    client_ip = Column(INET, nullable=True)

    details = Column(
        JSONB,
        nullable=False,
        server_default="{}",
    )

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
