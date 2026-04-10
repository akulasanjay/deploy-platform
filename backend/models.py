import enum
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, Enum, ForeignKey, Boolean
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


class Environment(str, enum.Enum):
    dev = "dev"
    qa = "qa"
    staging = "staging"
    production = "production"


PROMOTION_ORDER = [Environment.dev, Environment.qa, Environment.staging, Environment.production]


class DeploymentStatus(str, enum.Enum):
    pending = "pending"
    building = "building"
    deploying = "deploying"
    deployed = "deployed"
    failed = "failed"
    awaiting_approval = "awaiting_approval"
    approved = "approved"
    rejected = "rejected"


class App(Base):
    __tablename__ = "apps"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, unique=True, nullable=False)
    repo_url = Column(String, nullable=False)
    runtime = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    deployments = relationship("Deployment", back_populates="app")


class Deployment(Base):
    __tablename__ = "deployments"
    id = Column(Integer, primary_key=True, autoincrement=True)
    app_id = Column(Integer, ForeignKey("apps.id"), nullable=False)
    environment = Column(Enum(Environment), nullable=False)
    version = Column(String, nullable=False)
    status = Column(Enum(DeploymentStatus), default=DeploymentStatus.pending)
    is_rollback = Column(Boolean, default=False)
    rolled_back_from = Column(Integer, ForeignKey("deployments.id"), nullable=True)
    rollback_reason = Column(String, nullable=True)
    approved_by = Column(String, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    app = relationship("App", back_populates="deployments")
