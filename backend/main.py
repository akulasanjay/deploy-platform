from datetime import datetime
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from models import Base, App, Deployment, Environment, DeploymentStatus, PROMOTION_ORDER
from schemas import AppCreate, AppResponse, DeployRequest, PromoteRequest, ApprovalRequest, RollbackRequest, DeploymentResponse

DATABASE_URL = "postgresql://deploy_user:deploy_pass@localhost:5432/deploy_platform"

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Deploy Platform")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.post("/api/apps", response_model=AppResponse)
def register_app(payload: AppCreate, db: Session = Depends(get_db)):
    if db.query(App).filter(App.name == payload.name).first():
        raise HTTPException(400, "App already exists")
    app_obj = App(**payload.model_dump())
    db.add(app_obj)
    db.commit()
    db.refresh(app_obj)
    return app_obj


@app.get("/api/apps", response_model=list[AppResponse])
def list_apps(db: Session = Depends(get_db)):
    return db.query(App).all()


@app.get("/api/apps/{app_id}", response_model=AppResponse)
def get_app(app_id: int, db: Session = Depends(get_db)):
    app_obj = db.query(App).filter(App.id == app_id).first()
    if not app_obj:
        raise HTTPException(404, "App not found")
    return app_obj


@app.post("/api/apps/{app_id}/deploy", response_model=DeploymentResponse)
def deploy(app_id: int, payload: DeployRequest, db: Session = Depends(get_db)):
    app_obj = db.query(App).filter(App.id == app_id).first()
    if not app_obj:
        raise HTTPException(404, "App not found")

    env_idx = PROMOTION_ORDER.index(payload.environment)
    if env_idx > 0:
        prev_env = PROMOTION_ORDER[env_idx - 1]
        prev_deploy = (
            db.query(Deployment)
            .filter(Deployment.app_id == app_id, Deployment.environment == prev_env,
                    Deployment.version == payload.version, Deployment.status == DeploymentStatus.approved)
            .first()
        )
        if not prev_deploy:
            raise HTTPException(400, f"Version {payload.version} must be approved in {prev_env.value} before deploying to {payload.environment.value}")

    deployment = Deployment(app_id=app_id, environment=payload.environment,
                            version=payload.version, status=DeploymentStatus.deploying)
    db.add(deployment)
    db.commit()
    db.refresh(deployment)

    # Simulate deploy success — in production, trigger actual pipeline here
    deployment.status = DeploymentStatus.deployed if payload.environment == Environment.dev else DeploymentStatus.awaiting_approval
    db.commit()
    db.refresh(deployment)
    return deployment


@app.post("/api/apps/{app_id}/approve", response_model=DeploymentResponse)
def approve(app_id: int, payload: ApprovalRequest, db: Session = Depends(get_db)):
    deployment = (
        db.query(Deployment)
        .filter(Deployment.app_id == app_id, Deployment.status == DeploymentStatus.awaiting_approval)
        .order_by(Deployment.created_at.desc())
        .first()
    )
    if not deployment:
        raise HTTPException(404, "No deployment awaiting approval")

    if payload.approved:
        deployment.status = DeploymentStatus.approved
        deployment.approved_by = payload.approved_by
        deployment.approved_at = datetime.utcnow()
    else:
        deployment.status = DeploymentStatus.rejected
        deployment.approved_by = payload.approved_by

    db.commit()
    db.refresh(deployment)
    return deployment


@app.post("/api/apps/{app_id}/promote", response_model=DeploymentResponse)
def promote(app_id: int, payload: PromoteRequest, db: Session = Depends(get_db)):
    current_idx = PROMOTION_ORDER.index(payload.from_environment)
    if current_idx >= len(PROMOTION_ORDER) - 1:
        raise HTTPException(400, "Already at production, cannot promote further")

    approved = (
        db.query(Deployment)
        .filter(Deployment.app_id == app_id, Deployment.environment == payload.from_environment,
                Deployment.version == payload.version, Deployment.status == DeploymentStatus.approved)
        .first()
    )
    if not approved:
        raise HTTPException(400, f"Version {payload.version} not approved in {payload.from_environment.value}")

    next_env = PROMOTION_ORDER[current_idx + 1]

    if next_env == Environment.production:
        raise HTTPException(400, "Production deployment requires manual trigger. Use /deploy with environment=production.")

    deployment = Deployment(app_id=app_id, environment=next_env,
                            version=payload.version, status=DeploymentStatus.awaiting_approval)
    db.add(deployment)
    db.commit()
    db.refresh(deployment)
    return deployment


@app.get("/api/apps/{app_id}/deployments", response_model=list[DeploymentResponse])
def deployment_history(app_id: int, db: Session = Depends(get_db)):
    return db.query(Deployment).filter(Deployment.app_id == app_id).order_by(Deployment.created_at.desc()).all()


@app.post("/api/apps/{app_id}/rollback", response_model=DeploymentResponse)
def rollback(app_id: int, payload: RollbackRequest, db: Session = Depends(get_db)):
    app_obj = db.query(App).filter(App.id == app_id).first()
    if not app_obj:
        raise HTTPException(404, "App not found")

    # Rollback only allowed in dev and QA
    if payload.environment in (Environment.staging, Environment.production):
        raise HTTPException(400, f"Rollback is not allowed in {payload.environment.value}. Redeploy a fixed version through the pipeline instead.")

    successful = (
        db.query(Deployment)
        .filter(Deployment.app_id == app_id, Deployment.environment == payload.environment,
                Deployment.status.in_([DeploymentStatus.deployed, DeploymentStatus.approved]))
        .order_by(Deployment.created_at.desc())
        .limit(2)
        .all()
    )
    if len(successful) < 2:
        raise HTTPException(400, f"No previous version to rollback to in {payload.environment.value}")

    current_deploy = successful[0]
    prev = successful[1]

    rollback_deploy = Deployment(
        app_id=app_id, environment=payload.environment, version=prev.version,
        status=DeploymentStatus.deployed, is_rollback=True,
        rolled_back_from=current_deploy.id, rollback_reason=payload.reason,
    )
    db.add(rollback_deploy)
    db.commit()
    db.refresh(rollback_deploy)
    return rollback_deploy
