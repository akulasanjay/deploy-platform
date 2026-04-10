from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from models import Environment, DeploymentStatus


class AppCreate(BaseModel):
    name: str
    repo_url: str
    runtime: str


class AppResponse(BaseModel):
    id: int
    name: str
    repo_url: str
    runtime: str
    created_at: datetime

    class Config:
        from_attributes = True


class DeployRequest(BaseModel):
    environment: Environment
    version: str


class PromoteRequest(BaseModel):
    from_environment: Environment
    version: str


class ApprovalRequest(BaseModel):
    approved_by: str
    approved: bool


class RollbackRequest(BaseModel):
    environment: Environment
    reason: Optional[str] = None


class DeploymentResponse(BaseModel):
    id: int
    app_id: int
    environment: Environment
    version: str
    status: DeploymentStatus
    is_rollback: bool = False
    rolled_back_from: Optional[int] = None
    rollback_reason: Optional[str] = None
    approved_by: Optional[str]
    approved_at: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True
