# DeployPlatform — Technical Code Reference

## Complete Line-by-Line Explanation of Every File

**Document Version:** 1.0
**Date:** April 10, 2026

---

## Table of Contents

1. Backend — Database Models (`backend/models.py`)
2. Backend — API Schemas (`backend/schemas.py`)
3. Backend — API Server (`backend/main.py`)
4. Backend — Dependencies (`backend/requirements.txt`)
5. Infrastructure — VPC Module (`infra/modules/vpc/main.tf`)
6. Infrastructure — EKS Module (`infra/modules/eks/main.tf`)
7. Infrastructure — RDS Module (`infra/modules/rds/main.tf`)
8. Infrastructure — ALB Module (`infra/modules/alb/main.tf`)
9. Infrastructure — Environment Configs (`infra/environments/`)
10. Kubernetes — Helm Chart Values (`helm/app-template/values.yaml`)
11. Kubernetes — Deployment Template (`helm/app-template/templates/deployment.yaml`)
12. Kubernetes — Service Template (`helm/app-template/templates/service.yaml`)
13. CI/CD — GitHub Actions Pipeline (`pipelines/.github/workflows/deploy.yml`)
14. Database — SQL Migration (`db/migrations/001_initial.sql`)

---

## 1. Backend — Database Models

**File:** `backend/models.py`
**Purpose:** Defines the database tables and enums used by the entire platform.

```python
import enum
from datetime import datetime
from sqlalchemy import Column, String, Integer, DateTime, Enum, ForeignKey, Boolean
from sqlalchemy.orm import declarative_base, relationship
```
- `enum` — Python's built-in enum module, used to define fixed sets of values (environments, statuses)
- `datetime` — For timestamping when records are created
- `sqlalchemy` imports — SQLAlchemy is the ORM (Object Relational Mapper) that maps Python classes to PostgreSQL tables
  - `Column` — Defines a column in a database table
  - `String, Integer, DateTime, Boolean` — Column data types
  - `Enum` — Maps Python enums to PostgreSQL ENUM types
  - `ForeignKey` — Creates a relationship between two tables
- `declarative_base` — Creates a base class that all database models inherit from
- `relationship` — Defines how two tables are linked (e.g., an App has many Deployments)

```python
Base = declarative_base()
```
- Creates the base class. Every model that inherits from `Base` becomes a database table.

```python
class Environment(str, enum.Enum):
    dev = "dev"
    qa = "qa"
    staging = "staging"
    production = "production"
```
- Defines the four deployment environments as a fixed enum
- Inherits from both `str` and `enum.Enum` so values can be used as strings in API responses
- These are the ONLY valid environments — the database will reject anything else

```python
PROMOTION_ORDER = [Environment.dev, Environment.qa, Environment.staging, Environment.production]
```
- Defines the strict promotion chain: dev → qa → staging → production
- Used by the API to enforce that you can't skip environments (e.g., can't go from dev directly to production)

```python
class DeploymentStatus(str, enum.Enum):
    pending = "pending"              # Deployment created but not started
    building = "building"            # Docker image is being built
    deploying = "deploying"          # Helm is deploying to Kubernetes
    deployed = "deployed"            # Successfully running in the environment
    failed = "failed"                # Deployment failed
    awaiting_approval = "awaiting_approval"  # Deployed, waiting for QA/staging team to approve
    approved = "approved"            # Approved for promotion to next environment
    rejected = "rejected"            # Rejected — cannot be promoted
```
- Every deployment goes through these statuses
- The approval flow: deploying → deployed/awaiting_approval → approved/rejected

```python
class App(Base):
    __tablename__ = "apps"
```
- Defines the `apps` table in PostgreSQL
- `__tablename__` tells SQLAlchemy what to name the actual database table

```python
    id = Column(Integer, primary_key=True, autoincrement=True)
```
- Auto-incrementing integer primary key (1, 2, 3, ...)

```python
    name = Column(String, unique=True, nullable=False)
```
- Application name — must be unique (no two apps with the same name), cannot be empty

```python
    repo_url = Column(String, nullable=False)
```
- Git repository URL (e.g., https://github.com/org/my-app) — required

```python
    runtime = Column(String, nullable=False)
```
- Application runtime (e.g., "nodejs", "python", "java", "go") — required

```python
    created_at = Column(DateTime, default=datetime.utcnow)
```
- Timestamp of when the app was registered — auto-set to current UTC time

```python
    deployments = relationship("Deployment", back_populates="app")
```
- One-to-many relationship: one App has many Deployments
- `back_populates` creates a two-way link (Deployment can access its App, App can access its Deployments)

```python
class Deployment(Base):
    __tablename__ = "deployments"
```
- Defines the `deployments` table — this is the core table that tracks every deployment action

```python
    id = Column(Integer, primary_key=True, autoincrement=True)
    app_id = Column(Integer, ForeignKey("apps.id"), nullable=False)
```
- `app_id` links each deployment to an app via foreign key — if the app is deleted, orphan deployments are handled by the DB

```python
    environment = Column(Enum(Environment), nullable=False)
```
- Which environment this deployment targets (dev/qa/staging/production) — stored as PostgreSQL ENUM

```python
    version = Column(String, nullable=False)
```
- Version tag being deployed (e.g., "v2.1.0", "abc123")

```python
    status = Column(Enum(DeploymentStatus), default=DeploymentStatus.pending)
```
- Current status of this deployment — defaults to "pending" when created

```python
    is_rollback = Column(Boolean, default=False)
```
- Flag indicating whether this deployment is a rollback (True) or a normal deploy (False)

```python
    rolled_back_from = Column(Integer, ForeignKey("deployments.id"), nullable=True)
```
- If this is a rollback, this points to the deployment ID that was rolled back FROM — creates an audit trail

```python
    rollback_reason = Column(String, nullable=True)
```
- Optional text explaining why the rollback was performed

```python
    approved_by = Column(String, nullable=True)
    approved_at = Column(DateTime, nullable=True)
```
- Who approved this deployment and when — null until someone approves

```python
    created_at = Column(DateTime, default=datetime.utcnow)
    app = relationship("App", back_populates="deployments")
```
- Timestamp + back-reference to the parent App

---

## 2. Backend — API Schemas

**File:** `backend/schemas.py`
**Purpose:** Defines the shape of API requests and responses using Pydantic validation.

```python
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel
from models import Environment, DeploymentStatus
```
- `Pydantic BaseModel` — Automatically validates incoming JSON data against the schema
- If a request doesn't match the schema, FastAPI returns a 422 error with details

```python
class AppCreate(BaseModel):
    name: str          # Required: application name
    repo_url: str      # Required: git repository URL
    runtime: str       # Required: runtime (nodejs, python, etc.)
```
- Schema for `POST /api/apps` — what the client must send to register an app

```python
class AppResponse(BaseModel):
    id: int
    name: str
    repo_url: str
    runtime: str
    created_at: datetime

    class Config:
        from_attributes = True    # Allows converting SQLAlchemy model → Pydantic response
```
- Schema for what the API returns when you query an app
- `from_attributes = True` tells Pydantic to read data from SQLAlchemy object attributes

```python
class DeployRequest(BaseModel):
    environment: Environment    # Which environment to deploy to
    version: str                # Version tag to deploy
```
- Schema for `POST /api/apps/{id}/deploy`

```python
class PromoteRequest(BaseModel):
    from_environment: Environment    # Current environment to promote FROM
    version: str                     # Version to promote
```
- Schema for `POST /api/apps/{id}/promote` — promotes a version to the next environment

```python
class ApprovalRequest(BaseModel):
    approved_by: str     # Name of the person approving
    approved: bool       # True = approve, False = reject
```
- Schema for `POST /api/apps/{id}/approve`

```python
class RollbackRequest(BaseModel):
    environment: Environment         # Which environment to rollback
    reason: Optional[str] = None     # Optional reason for the rollback
```
- Schema for `POST /api/apps/{id}/rollback`
- Only works for dev and QA (API blocks staging/production)

```python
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
```
- Full deployment response — includes rollback tracking fields

---

## 3. Backend — API Server

**File:** `backend/main.py`
**Purpose:** The main FastAPI application with all API endpoints.

```python
DATABASE_URL = "postgresql://deploy_user:deploy_pass@localhost:5432/deploy_platform"
```
- PostgreSQL connection string: user `deploy_user`, database `deploy_platform`, running on localhost port 5432

```python
engine = create_engine(DATABASE_URL)
```
- Creates the database connection engine — manages connection pooling

```python
SessionLocal = sessionmaker(bind=engine)
```
- Session factory — each API request gets its own database session

```python
Base.metadata.create_all(bind=engine)
```
- Auto-creates all tables defined in models.py if they don't exist yet

```python
app = FastAPI(title="Deploy Platform")
```
- Creates the FastAPI application instance — auto-generates OpenAPI docs at `/docs`

```python
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```
- Dependency injection: gives each endpoint a database session, automatically closes it when done

### Endpoint: Register App
```python
@app.post("/api/apps", response_model=AppResponse)
def register_app(payload: AppCreate, db: Session = Depends(get_db)):
```
- `POST /api/apps` — registers a new application
- `payload: AppCreate` — FastAPI validates the request body against AppCreate schema
- `Depends(get_db)` — injects a database session

```python
    if db.query(App).filter(App.name == payload.name).first():
        raise HTTPException(400, "App already exists")
```
- Checks if an app with this name already exists — prevents duplicates

```python
    app_obj = App(**payload.model_dump())
```
- Creates a new App object from the validated request data

```python
    db.add(app_obj)
    db.commit()
    db.refresh(app_obj)
    return app_obj
```
- Saves to database, commits the transaction, refreshes to get the auto-generated ID, returns the result

### Endpoint: Deploy
```python
@app.post("/api/apps/{app_id}/deploy", response_model=DeploymentResponse)
def deploy(app_id: int, payload: DeployRequest, db: Session = Depends(get_db)):
```
- `POST /api/apps/1/deploy` — deploys a version to a specific environment

```python
    env_idx = PROMOTION_ORDER.index(payload.environment)
    if env_idx > 0:
        prev_env = PROMOTION_ORDER[env_idx - 1]
```
- Finds where the target environment sits in the promotion chain
- If it's not dev (index 0), it checks the previous environment

```python
        prev_deploy = (
            db.query(Deployment)
            .filter(Deployment.app_id == app_id, Deployment.environment == prev_env,
                    Deployment.version == payload.version, Deployment.status == DeploymentStatus.approved)
            .first()
        )
        if not prev_deploy:
            raise HTTPException(400, f"Version {payload.version} must be approved in {prev_env.value}...")
```
- **This is the gate enforcement**: to deploy to QA, the version must be approved in dev. To deploy to staging, it must be approved in QA. And so on.

```python
    deployment.status = DeploymentStatus.deployed if payload.environment == Environment.dev else DeploymentStatus.awaiting_approval
```
- Dev deploys go straight to "deployed" (no approval needed)
- All other environments go to "awaiting_approval" — someone must approve before promotion

### Endpoint: Approve
```python
@app.post("/api/apps/{app_id}/approve", response_model=DeploymentResponse)
def approve(app_id: int, payload: ApprovalRequest, db: Session = Depends(get_db)):
```
- Finds the most recent deployment awaiting approval for this app
- Sets status to "approved" or "rejected" based on the request
- Records who approved and when

### Endpoint: Promote
```python
@app.post("/api/apps/{app_id}/promote", response_model=DeploymentResponse)
def promote(app_id: int, payload: PromoteRequest, db: Session = Depends(get_db)):
```
- Moves a version from one environment to the next in the chain

```python
    if next_env == Environment.production:
        raise HTTPException(400, "Production deployment requires manual trigger. Use /deploy with environment=production.")
```
- **Production block**: you cannot auto-promote to production. Must manually call `/deploy` with `environment=production`.

### Endpoint: Rollback
```python
@app.post("/api/apps/{app_id}/rollback", response_model=DeploymentResponse)
def rollback(app_id: int, payload: RollbackRequest, db: Session = Depends(get_db)):
```

```python
    if payload.environment in (Environment.staging, Environment.production):
        raise HTTPException(400, f"Rollback is not allowed in {payload.environment.value}...")
```
- **Rollback is blocked for staging and production** — must redeploy a fixed version through the pipeline

```python
    successful = (
        db.query(Deployment)
        .filter(...status.in_([DeploymentStatus.deployed, DeploymentStatus.approved]))
        .order_by(Deployment.created_at.desc())
        .limit(2)
        .all()
    )
```
- Finds the last 2 successful deployments — current one and the one before it

```python
    rollback_deploy = Deployment(
        ..., version=prev.version, status=DeploymentStatus.deployed, is_rollback=True,
        rolled_back_from=current_deploy.id, rollback_reason=payload.reason,
    )
```
- Creates a new deployment record that redeploys the previous version
- Marks it as a rollback with a reference to what was rolled back from

---

## 4. Backend — Dependencies

**File:** `backend/requirements.txt`

```
fastapi==0.115.0        # Web framework — handles HTTP requests, validation, OpenAPI docs
uvicorn==0.30.0         # ASGI server — runs the FastAPI app (python -m uvicorn main:app)
sqlalchemy==2.0.35      # ORM — maps Python classes to PostgreSQL tables
psycopg2-binary==2.9.9  # PostgreSQL driver — lets SQLAlchemy talk to PostgreSQL
pydantic==2.9.0         # Data validation — validates API request/response schemas
```

---

## 5. Infrastructure — VPC Module

**File:** `infra/modules/vpc/main.tf`
**Purpose:** Creates an isolated AWS Virtual Private Cloud (network) for each environment.

```hcl
variable "project" { type = string }
variable "env" { type = string }
variable "vpc_cidr" { default = "10.0.0.0/16" }
```
- **Input variables** passed in from the environment config
- `project` — project name (e.g., "deploy-platform")
- `env` — environment name (e.g., "dev", "qa", "staging", "production")
- `vpc_cidr` — IP address range for the entire VPC. `10.0.0.0/16` gives 65,536 IP addresses

```hcl
resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  tags = { Name = "${var.project}-${var.env}-vpc" }
}
```
- **Creates the VPC** — an isolated virtual network in AWS
- `enable_dns_hostnames` — allows instances to get DNS names (needed for EKS and RDS)
- Tagged with project and environment name for identification

```hcl
data "aws_availability_zones" "available" {}
```
- **Fetches available AZs** in the region (e.g., us-east-1a, us-east-1b) — used to spread subnets across AZs for high availability

```hcl
resource "aws_subnet" "public" {
  count                   = 2
  vpc_id                  = aws_vpc.main.id
  cidr_block              = cidrsubnet(var.vpc_cidr, 8, count.index)
  availability_zone       = data.aws_availability_zones.available.names[count.index]
  map_public_ip_on_launch = true
}
```
- **Creates 2 public subnets** (one per AZ)
- `cidrsubnet(var.vpc_cidr, 8, 0)` = `10.0.0.0/24` (256 IPs), `cidrsubnet(..., 8, 1)` = `10.0.1.0/24`
- `map_public_ip_on_launch` — instances in these subnets get public IPs
- **Hosts:** ALB (load balancer) and NAT Gateway

```hcl
resource "aws_subnet" "private" {
  count             = 2
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(var.vpc_cidr, 8, count.index + 10)
  availability_zone = data.aws_availability_zones.available.names[count.index]
}
```
- **Creates 2 private subnets** (one per AZ)
- `count.index + 10` offsets the CIDR: `10.0.10.0/24` and `10.0.11.0/24`
- No public IPs — these are isolated from the internet
- **Hosts:** EKS worker nodes and RDS database

```hcl
resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.main.id
}
```
- **Internet Gateway** — allows resources in public subnets to reach the internet and be reached from the internet (for ALB)

```hcl
resource "aws_eip" "nat" { domain = "vpc" }

resource "aws_nat_gateway" "nat" {
  allocation_id = aws_eip.nat.id
  subnet_id     = aws_subnet.public[0].id
}
```
- **Elastic IP** — a static public IP address for the NAT Gateway
- **NAT Gateway** — allows resources in private subnets (EKS, RDS) to make outbound internet requests (e.g., pull Docker images) WITHOUT being directly accessible from the internet

```hcl
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route { cidr_block = "0.0.0.0/0"; gateway_id = aws_internet_gateway.igw.id }
}
```
- **Public route table** — routes all outbound traffic (`0.0.0.0/0` = everything) through the Internet Gateway

```hcl
resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
  route { cidr_block = "0.0.0.0/0"; nat_gateway_id = aws_nat_gateway.nat.id }
}
```
- **Private route table** — routes all outbound traffic through the NAT Gateway (internet access without exposure)

```hcl
resource "aws_route_table_association" "public" {
  count          = 2
  subnet_id      = aws_subnet.public[count.index].id
  route_table_id = aws_route_table.public.id
}

resource "aws_route_table_association" "private" {
  count          = 2
  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}
```
- **Associates subnets with route tables** — public subnets use the public route table, private subnets use the private route table

```hcl
output "vpc_id" { value = aws_vpc.main.id }
output "public_subnet_ids" { value = aws_subnet.public[*].id }
output "private_subnet_ids" { value = aws_subnet.private[*].id }
```
- **Outputs** — exposes the VPC ID and subnet IDs so other modules (EKS, RDS, ALB) can reference them

---

## 6. Infrastructure — EKS Module

**File:** `infra/modules/eks/main.tf`
**Purpose:** Creates a managed Kubernetes cluster (Amazon EKS) where applications run.

```hcl
variable "project" { type = string }
variable "env" { type = string }
variable "vpc_id" { type = string }
variable "subnet_ids" { type = list(string) }
variable "node_instance_type" { default = "t3.medium" }
variable "desired_nodes" { default = 2 }
```
- `subnet_ids` — private subnets from the VPC module (EKS nodes run in private subnets)
- `node_instance_type` — EC2 instance size for worker nodes (t3.medium = 2 vCPU, 4GB RAM)
- `desired_nodes` — how many worker nodes to run (varies per environment)

```hcl
resource "aws_iam_role" "eks_cluster" {
  name = "${var.project}-${var.env}-eks-role"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{ Action = "sts:AssumeRole", Effect = "Allow", Principal = { Service = "eks.amazonaws.com" } }]
  })
}
```
- **IAM Role for the EKS cluster** — allows the EKS service to manage AWS resources on your behalf
- `assume_role_policy` — only the EKS service can assume this role (security)

```hcl
resource "aws_iam_role_policy_attachment" "eks_cluster" {
  role       = aws_iam_role.eks_cluster.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEKSClusterPolicy"
}
```
- **Attaches the EKS cluster policy** — gives the cluster permission to manage networking, logging, etc.

```hcl
resource "aws_eks_cluster" "main" {
  name     = "${var.project}-${var.env}"
  role_arn = aws_iam_role.eks_cluster.arn
  vpc_config { subnet_ids = var.subnet_ids }
}
```
- **Creates the EKS cluster** — the Kubernetes control plane
- Named like `deploy-platform-dev`, `deploy-platform-production`
- Runs in the private subnets

```hcl
resource "aws_iam_role" "node_group" {
  name = "${var.project}-${var.env}-node-role"
  assume_role_policy = jsonencode({
    ...Principal = { Service = "ec2.amazonaws.com" }...
  })
}
```
- **IAM Role for worker nodes** — EC2 instances that run your containers

```hcl
resource "aws_iam_role_policy_attachment" "node_worker" {
  ...policy_arn = "arn:aws:iam::aws:policy/AmazonEKSWorkerNodePolicy"
}
resource "aws_iam_role_policy_attachment" "node_cni" {
  ...policy_arn = "arn:aws:iam::aws:policy/AmazonEKS_CNI_Policy"
}
resource "aws_iam_role_policy_attachment" "node_ecr" {
  ...policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}
```
- **Three policies attached to worker nodes:**
  - `EKSWorkerNodePolicy` — allows nodes to join the cluster
  - `EKS_CNI_Policy` — allows pod networking (each pod gets its own IP)
  - `EC2ContainerRegistryReadOnly` — allows nodes to pull Docker images from ECR

```hcl
resource "aws_eks_node_group" "main" {
  cluster_name    = aws_eks_cluster.main.name
  node_group_name = "${var.project}-${var.env}-nodes"
  node_role_arn   = aws_iam_role.node_group.arn
  subnet_ids      = var.subnet_ids
  instance_types  = [var.node_instance_type]
  scaling_config {
    desired_size = var.desired_nodes
    max_size     = var.desired_nodes + 2
    min_size     = 1
  }
}
```
- **Creates the managed node group** — the actual EC2 instances running containers
- `scaling_config` — auto-scaling: starts at `desired_nodes`, can scale up by 2 more, minimum 1
- For dev: 1 node. For production: 3 nodes, can scale to 5.

---

## 7. Infrastructure — RDS Module

**File:** `infra/modules/rds/main.tf`
**Purpose:** Creates a managed PostgreSQL database for the platform.

```hcl
resource "aws_db_subnet_group" "main" {
  name       = "${var.project}-${var.env}-db-subnet"
  subnet_ids = var.subnet_ids
}
```
- **DB Subnet Group** — tells RDS which subnets to place the database in (private subnets — no public access)

```hcl
resource "aws_security_group" "rds" {
  name   = "${var.project}-${var.env}-rds-sg"
  vpc_id = var.vpc_id
  ingress { from_port = 5432; to_port = 5432; protocol = "tcp"; cidr_blocks = ["10.0.0.0/16"] }
  egress { from_port = 0; to_port = 0; protocol = "-1"; cidr_blocks = ["0.0.0.0/0"] }
}
```
- **Security Group (firewall)** for the database
- `ingress` — allows inbound connections on port 5432 (PostgreSQL) ONLY from within the VPC (`10.0.0.0/16`)
- `egress` — allows all outbound traffic
- **No public access** — only EKS nodes inside the VPC can reach the database

```hcl
resource "aws_db_instance" "main" {
  identifier             = "${var.project}-${var.env}-db"
  engine                 = "postgres"
  engine_version         = "15"
  instance_class         = var.instance_class
  allocated_storage      = 20
  db_name                = "deploy_platform"
  username               = "deploy_user"
  manage_master_user_password = true
  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.rds.id]
  skip_final_snapshot    = true
}
```
- **Creates the PostgreSQL RDS instance**
- `engine = "postgres"`, `engine_version = "15"` — PostgreSQL version 15
- `instance_class` — varies per environment (t3.micro for dev, t3.medium for production)
- `allocated_storage = 20` — 20 GB disk
- `manage_master_user_password = true` — AWS auto-generates and stores the password in Secrets Manager (no hardcoded passwords)
- `skip_final_snapshot = true` — doesn't create a snapshot when the DB is deleted (for non-production; change for production)

---

## 8. Infrastructure — ALB Module

**File:** `infra/modules/alb/main.tf`
**Purpose:** Creates an Application Load Balancer that routes internet traffic to the Kubernetes cluster.

```hcl
resource "aws_security_group" "alb" {
  ...
  ingress { from_port = 80; to_port = 80; protocol = "tcp"; cidr_blocks = ["0.0.0.0/0"] }
  ingress { from_port = 443; to_port = 443; protocol = "tcp"; cidr_blocks = ["0.0.0.0/0"] }
  egress { from_port = 0; to_port = 0; protocol = "-1"; cidr_blocks = ["0.0.0.0/0"] }
}
```
- **ALB Security Group** — allows inbound HTTP (80) and HTTPS (443) from anywhere on the internet
- This is the ONLY resource exposed to the public internet

```hcl
resource "aws_lb" "main" {
  name               = "${var.project}-${var.env}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = var.subnet_ids
}
```
- **Creates the ALB** — sits in public subnets, receives traffic from the internet
- `internal = false` — internet-facing (not internal-only)
- `load_balancer_type = "application"` — Layer 7 (HTTP/HTTPS) load balancer

```hcl
resource "aws_lb_target_group" "main" {
  name        = "${var.project}-${var.env}-tg"
  port        = 80
  protocol    = "HTTP"
  vpc_id      = var.vpc_id
  target_type = "ip"
  health_check { path = "/health" }
}
```
- **Target Group** — defines where the ALB sends traffic
- `target_type = "ip"` — routes to pod IPs in Kubernetes (not EC2 instance IPs)
- `health_check` — ALB checks `/health` endpoint to verify pods are healthy

```hcl
resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"
  default_action { type = "forward"; target_group_arn = aws_lb_target_group.main.arn }
}
```
- **Listener** — listens on port 80 and forwards all traffic to the target group (Kubernetes pods)

---

## 9. Infrastructure — Environment Configs

**File:** `infra/environments/dev/main.tf` (and qa/, staging/, production/)
**Purpose:** Wires together all modules for a specific environment with appropriate sizing.

```hcl
terraform {
  required_providers { aws = { source = "hashicorp/aws", version = "~> 5.0" } }
  backend "s3" { bucket = "deploy-platform-tfstate"; key = "dev/terraform.tfstate"; region = "us-east-1" }
}
```
- `required_providers` — uses AWS provider version 5.x
- `backend "s3"` — stores Terraform state in S3 bucket. Each environment has its own state file (`dev/terraform.tfstate`, `qa/terraform.tfstate`, etc.) so they're completely independent

```hcl
locals { project = "deploy-platform"; env = "dev" }
```
- Local variables passed to all modules

```hcl
module "vpc" {
  source  = "../../modules/vpc"
  project = local.project
  env     = local.env
}
```
- **Creates the VPC** using the shared module — each environment gets its own isolated VPC

```hcl
module "eks" {
  source     = "../../modules/eks"
  ...
  subnet_ids = module.vpc.private_subnet_ids    # EKS runs in private subnets
  desired_nodes = 1                              # Dev only needs 1 node
}
```
- **Creates EKS** — references VPC outputs. Dev gets 1 node, production gets 3.

**Environment sizing differences:**

| Setting | Dev | QA | Staging | Production |
|---|---|---|---|---|
| `desired_nodes` | 1 | 2 | 2 | 3 |
| `node_instance_type` | t3.medium (default) | t3.medium | t3.medium | t3.large |
| `instance_class` (RDS) | db.t3.micro (default) | db.t3.micro | db.t3.small | db.t3.medium |

---

## 10. Kubernetes — Helm Chart Values

**File:** `helm/app-template/values.yaml`
**Purpose:** Default configuration values for deploying any application to Kubernetes. Environment-specific overrides at the bottom.

```yaml
replicaCount: 1
```
- **Number of pod replicas** — how many copies of the app run simultaneously. Default 1, production uses 3.

```yaml
revisionHistoryLimit: 5
```
- **How many old ReplicaSets Kubernetes keeps** — enables `helm rollback` by retaining previous deployment versions. Dev keeps 3, production keeps 10.

```yaml
image:
  repository: ""          # Docker image URL (set during deploy, e.g., 123456.dkr.ecr.us-east-1.amazonaws.com/my-app)
  tag: "latest"           # Image version tag (set during deploy, e.g., "v2.1.0")
  pullPolicy: IfNotPresent  # Only pull image if not already cached on the node
```

```yaml
service:
  type: ClusterIP     # Internal-only service (ALB handles external traffic)
  port: 80            # Port the service listens on inside the cluster
  targetPort: 8080    # Port the application container listens on
```

```yaml
strategy:
  maxSurge: "25%"         # During rolling update, allow 25% extra pods above desired count
  maxUnavailable: "0"     # Never take down existing pods until new ones are healthy
```
- **Rolling update strategy** — ensures zero downtime during deployments
- `maxUnavailable: "0"` means the old pods keep running until new pods pass health checks

```yaml
healthCheck:
  path: /health        # URL path the probes hit to check if the app is alive
  initialDelay: 10     # Wait 10 seconds after container starts before first check
  period: 5            # Check every 5 seconds
```

```yaml
resources:
  requests:
    cpu: 100m          # Minimum CPU guaranteed (100 millicores = 0.1 CPU)
    memory: 128Mi      # Minimum memory guaranteed (128 MB)
  limits:
    cpu: 500m          # Maximum CPU allowed (500 millicores = 0.5 CPU)
    memory: 512Mi      # Maximum memory allowed (512 MB) — killed if exceeded
```

```yaml
environments:
  dev:
    replicaCount: 1
    revisionHistoryLimit: 3
    strategy:
      maxSurge: "100%"          # Dev: spin up all new pods at once (fast, don't care about resources)
      maxUnavailable: "50%"     # Dev: OK to have some downtime during deploy (speed over safety)
  qa:
    replicaCount: 2
    revisionHistoryLimit: 5
    strategy:
      maxSurge: "50%"
      maxUnavailable: "0"       # QA: zero downtime (testing should reflect production behavior)
  staging:
    replicaCount: 2
    revisionHistoryLimit: 5
    strategy:
      maxSurge: "25%"
      maxUnavailable: "0"       # Staging: mirrors production strategy exactly
  production:
    replicaCount: 3
    revisionHistoryLimit: 10    # Production: keep 10 old versions for rollback history
    strategy:
      maxSurge: "25%"           # Production: conservative — only 25% extra pods
      maxUnavailable: "0"       # Production: NEVER take down a pod until replacement is healthy
    resources:
      requests:
        cpu: 250m               # Production gets more guaranteed CPU
        memory: 256Mi
      limits:
        cpu: "1"                # Production can use up to 1 full CPU
        memory: 1Gi             # Production can use up to 1 GB memory
```

---

## 11. Kubernetes — Deployment Template

**File:** `helm/app-template/templates/deployment.yaml`
**Purpose:** Kubernetes Deployment manifest template — defines how the application runs in the cluster.

```yaml
apiVersion: apps/v1
kind: Deployment
```
- **Kubernetes Deployment resource** — manages a set of identical pods and handles rolling updates

```yaml
metadata:
  name: {{ .Release.Name }}
  labels:
    app: {{ .Release.Name }}
```
- `{{ .Release.Name }}` — Helm template variable, replaced with the app name at deploy time (e.g., "my-app")

```yaml
spec:
  replicas: {{ .Values.replicaCount }}
```
- Number of pod copies — pulled from values.yaml (1 for dev, 3 for production)

```yaml
  revisionHistoryLimit: {{ .Values.revisionHistoryLimit | default 5 }}
```
- How many old ReplicaSets to keep — enables `kubectl rollout undo` and `helm rollback`

```yaml
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: {{ .Values.strategy.maxSurge | default "25%" }}
      maxUnavailable: {{ .Values.strategy.maxUnavailable | default "0" }}
```
- **RollingUpdate** — replaces pods gradually (not all at once)
- `maxSurge` — how many extra pods can exist during the update
- `maxUnavailable` — how many pods can be down during the update (0 = zero downtime)

```yaml
  selector:
    matchLabels:
      app: {{ .Release.Name }}
```
- Tells the Deployment which pods it manages — matches pods with label `app: my-app`

```yaml
  template:
    metadata:
      labels:
        app: {{ .Release.Name }}
    spec:
      containers:
        - name: {{ .Release.Name }}
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
```
- **Pod template** — defines what each pod looks like
- `image` — the Docker image to run (e.g., `123456.dkr.ecr.us-east-1.amazonaws.com/my-app:v2.1.0`)

```yaml
          readinessProbe:
            httpGet:
              path: {{ .Values.healthCheck.path | default "/health" }}
              port: {{ .Values.service.targetPort }}
            initialDelaySeconds: {{ .Values.healthCheck.initialDelay | default 10 }}
            periodSeconds: {{ .Values.healthCheck.period | default 5 }}
```
- **Readiness Probe** — Kubernetes checks this endpoint to know if the pod is ready to receive traffic
- If the probe fails, the pod is removed from the Service (no traffic sent to it)
- Waits 10 seconds after start, then checks every 5 seconds

```yaml
          livenessProbe:
            httpGet:
              path: {{ .Values.healthCheck.path | default "/health" }}
              port: {{ .Values.service.targetPort }}
            initialDelaySeconds: {{ .Values.healthCheck.initialDelay | default 15 }}
            periodSeconds: {{ .Values.healthCheck.period | default 10 }}
```
- **Liveness Probe** — Kubernetes checks this to know if the pod is still alive
- If the probe fails, Kubernetes KILLS and RESTARTS the pod
- Starts checking after 15 seconds, checks every 10 seconds

```yaml
          resources:
            {{- toYaml .Values.resources | nindent 12 }}
```
- **Resource limits** — CPU and memory requests/limits from values.yaml

```yaml
          env:
            {{- range $key, $value := .Values.env }}
            - name: {{ $key }}
              value: {{ $value | quote }}
            {{- end }}
```
- **Environment variables** — injects any key-value pairs defined in `values.yaml` `env:` section into the container

---

## 12. Kubernetes — Service Template

**File:** `helm/app-template/templates/service.yaml`
**Purpose:** Creates a Kubernetes Service that provides a stable network endpoint for the pods.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: {{ .Release.Name }}
```
- **Kubernetes Service** — a stable internal DNS name and IP that routes to the pods

```yaml
spec:
  type: {{ .Values.service.type }}
```
- `ClusterIP` — internal-only (default). The ALB handles external traffic and routes to this service.

```yaml
  ports:
    - port: {{ .Values.service.port }}            # Port the service listens on (80)
      targetPort: {{ .Values.service.targetPort }} # Port on the container (8080)
      protocol: TCP
```
- Maps service port 80 → container port 8080

```yaml
  selector:
    app: {{ .Release.Name }}
```
- Routes traffic to all pods with label `app: my-app` — matches the Deployment's pod template

---

## 13. CI/CD — GitHub Actions Pipeline

**File:** `pipelines/.github/workflows/deploy.yml`
**Purpose:** Automated build, deploy, and rollback pipeline triggered manually.

```yaml
name: Deploy Pipeline

on:
  workflow_dispatch:
```
- **Manual trigger only** — this pipeline is NOT triggered by git push. It must be triggered explicitly via GitHub UI or API.

```yaml
    inputs:
      app_name:
        description: "Application name"
        required: true
      environment:
        description: "Target environment"
        required: true
        type: choice
        options: [dev, qa, staging, production]
      version:
        description: "Version tag"
        required: true
      rollback:
        description: "Rollback to previous version"
        type: boolean
        default: false
```
- **Input parameters** — the person triggering the pipeline must provide:
  - `app_name` — which app to deploy
  - `environment` — which environment (dropdown with 4 options)
  - `version` — version tag (e.g., "v2.1.0")
  - `rollback` — checkbox: is this a rollback? (default: no)

```yaml
env:
  ECR_REGISTRY: ${{ vars.ECR_REGISTRY }}
  EKS_CLUSTER_PREFIX: deploy-platform
```
- **Global variables** — ECR registry URL from GitHub repo variables, cluster naming prefix

### Job: build
```yaml
  build:
    if: ${{ !inputs.rollback }}
```
- **Only runs for normal deploys** — skipped if rollback is checked (rollback reuses existing image)

```yaml
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${{ secrets.AWS_ROLE_ARN }}
```
- **Authenticates to AWS** using OIDC federation (no long-lived access keys stored in GitHub)

```yaml
      - uses: aws-actions/amazon-ecr-login@v2
```
- **Logs into ECR** — so Docker can push images to the private registry

```yaml
      - name: Build and push
        run: |
          docker build -t $ECR_REGISTRY/${{ inputs.app_name }}:${{ inputs.version }} .
          docker push $ECR_REGISTRY/${{ inputs.app_name }}:${{ inputs.version }}
```
- **Builds the Docker image** from the app's Dockerfile, tags it with the version, pushes to ECR

### Job: deploy-dev
```yaml
  deploy-dev:
    if: ${{ inputs.environment == 'dev' }}
    needs: build
```
- **Only runs when deploying to dev** — runs after build completes

```yaml
      - name: Deploy to dev
        run: |
          aws eks update-kubeconfig --name $EKS_CLUSTER_PREFIX-dev
          helm upgrade --install ${{ inputs.app_name }} ./helm/app-template \
            --set image.repository=$ECR_REGISTRY/${{ inputs.app_name }} \
            --set image.tag=${{ inputs.version }} \
            -f helm/app-template/values.yaml \
            --namespace dev --create-namespace
```
- `aws eks update-kubeconfig` — configures kubectl to talk to the dev EKS cluster
- `helm upgrade --install` — deploys (or updates) the app using the Helm chart
- `--set image.repository=...` — overrides the Docker image URL
- `--set image.tag=...` — overrides the version tag
- `--namespace dev --create-namespace` — deploys into the `dev` namespace (creates it if it doesn't exist)

### Job: qa-approval (Gate)
```yaml
  qa-approval:
    if: ${{ inputs.environment == 'staging' }}
    runs-on: ubuntu-latest
    environment: qa-approval
```
- **QA approval gate** — only runs when deploying to staging
- `environment: qa-approval` — GitHub Environment Protection Rule. The pipeline PAUSES here until a designated reviewer approves in the GitHub UI.

### Job: deploy-staging
```yaml
  deploy-staging:
    if: ${{ inputs.environment == 'staging' }}
    needs: [build, qa-approval]
```
- **Deploys to staging** — only after BOTH the build succeeds AND QA approves

### Job: verify-staging-approval
```yaml
  verify-staging-approval:
    if: ${{ inputs.environment == 'production' }}
```
- **Verification step** — when someone triggers a production deploy, this confirms the version was approved in staging

### Job: production-approval (Gate)
```yaml
  production-approval:
    if: ${{ inputs.environment == 'production' }}
    needs: verify-staging-approval
    environment: production-approval
```
- **Production approval gate** — pipeline PAUSES until a designated production approver clicks approve in GitHub

### Job: deploy-production
```yaml
  deploy-production:
    if: ${{ inputs.environment == 'production' }}
    needs: production-approval
```
- **Deploys to production** — only after manual trigger + staging verification + production approval
- Uses `replicaCount=3` for production

### Job: rollback
```yaml
  rollback:
    if: ${{ inputs.rollback && (inputs.environment == 'dev' || inputs.environment == 'qa') }}
```
- **Rollback job** — ONLY runs for dev and QA. Staging and production rollback is blocked.

```yaml
          if [[ "${{ inputs.environment }}" == "staging" || "${{ inputs.environment }}" == "production" ]]; then
            echo "❌ Rollback is not allowed in ${{ inputs.environment }}..."
            exit 1
          fi
```
- **Double safety check** — even if someone bypasses the `if` condition, the script itself blocks staging/production rollback

```yaml
          helm rollback ${{ inputs.app_name }} --namespace ${{ inputs.environment }}
          kubectl rollout status deployment/${{ inputs.app_name }} --namespace ${{ inputs.environment }} --timeout=300s
```
- `helm rollback` — reverts to the previous Helm release (uses the `revisionHistoryLimit` kept ReplicaSets)
- `kubectl rollout status` — waits up to 300 seconds for the rollback to complete and all pods to be healthy

---

## 14. Database — SQL Migration

**File:** `db/migrations/001_initial.sql`
**Purpose:** Creates the database schema from scratch.

```sql
CREATE TYPE environment_type AS ENUM ('dev', 'qa', 'staging', 'production');
```
- **PostgreSQL ENUM type** — restricts the environment column to only these 4 values. Any other value is rejected by the database.

```sql
CREATE TYPE deployment_status AS ENUM ('pending', 'building', 'deploying', 'deployed', 'failed', 'awaiting_approval', 'approved', 'rejected');
```
- **Deployment status ENUM** — all possible states a deployment can be in

```sql
CREATE TABLE apps (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    repo_url VARCHAR(500) NOT NULL,
    runtime VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);
```
- `SERIAL PRIMARY KEY` — auto-incrementing integer ID
- `UNIQUE NOT NULL` on name — no duplicates, no empty names
- `DEFAULT NOW()` — auto-sets creation timestamp

```sql
CREATE TABLE deployments (
    id SERIAL PRIMARY KEY,
    app_id INTEGER REFERENCES apps(id) ON DELETE CASCADE,
```
- `REFERENCES apps(id)` — foreign key linking to the apps table
- `ON DELETE CASCADE` — if an app is deleted, all its deployments are automatically deleted too

```sql
    environment environment_type NOT NULL,
    version VARCHAR(100) NOT NULL,
    status deployment_status DEFAULT 'pending',
```
- Uses the ENUM types defined above — database enforces valid values

```sql
    is_rollback BOOLEAN DEFAULT FALSE,
    rolled_back_from INTEGER REFERENCES deployments(id),
    rollback_reason TEXT,
```
- `is_rollback` — flags whether this record is a rollback
- `rolled_back_from` — self-referencing foreign key pointing to the deployment that was rolled back
- `rollback_reason` — free text explaining why

```sql
    approved_by VARCHAR(255),
    approved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);
```
- Approval tracking — null until someone approves

```sql
CREATE INDEX idx_deployments_app_env ON deployments(app_id, environment);
```
- **Composite index** — speeds up queries like "show all deployments for app X in environment Y" (used by every deploy/promote/rollback query)

```sql
CREATE INDEX idx_deployments_status ON deployments(status);
```
- **Status index** — speeds up queries like "find all deployments awaiting approval" (used by the approve endpoint)

```sql
CREATE INDEX idx_deployments_rollback ON deployments(app_id, environment, is_rollback);
```
- **Rollback index** — speeds up queries filtering by rollback status per app and environment

---

*End of Technical Code Reference*
