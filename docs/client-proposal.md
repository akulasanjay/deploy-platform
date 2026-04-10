# DeployPlatform

## Self-Service Deployment Solution for Modern Engineering Teams

---

**Document Version:** 1.0
**Date:** April 10, 2026
**Classification:** Confidential — For Client Review Only

---

## Table of Contents

1. Executive Summary
2. The Problem
3. Our Solution
4. Platform Features
5. Architecture Overview
6. AWS Infrastructure Design
7. Deployment Pipeline & Workflow
8. Environment Strategy
9. Security & Compliance
10. API Reference
11. Technology Stack
12. Implementation Plan
13. Support & Maintenance
14. Pricing Structure
15. Getting Started

---

## 1. Executive Summary

DeployPlatform is a self-service deployment portal that eliminates the complexity of shipping software to production. It gives engineering teams a simple, controlled interface to deploy applications across four environments — dev, QA, staging, and production — without requiring deep infrastructure or DevOps expertise.

The platform enforces your organization's standards automatically: every deployment follows the same pipeline, every promotion requires the right approvals, and every action is logged for audit. Engineers get speed. Leadership gets control. QA gets authority. DevOps gets their time back.

DeployPlatform runs entirely in your AWS account on production-grade infrastructure managed as code. Nothing is black-boxed. You own everything.

---

## 2. The Problem

Engineering organizations at scale face recurring deployment challenges:

**Slow, Manual Deployments**
Developers submit tickets to DevOps for every release. DevOps engineers manually run scripts, update configs, and babysit deployments. A single release can take hours or days.

**No Standardization**
Each team deploys differently. Some use scripts, some use CI/CD, some SSH into servers. There's no consistent process, which means inconsistent results.

**No Visibility**
Nobody knows what version is running where. When something breaks in production, the first 30 minutes are spent figuring out what changed.

**Risky Promotions**
Code moves from dev to production without structured gates. QA may or may not have tested it. Staging may or may not reflect production. Rollbacks are stressful and manual.

**DevOps Bottleneck**
Platform engineers spend 60-70% of their time on repetitive deployment tasks instead of building infrastructure improvements.

**Compliance Gaps**
There's no audit trail of who deployed what, when, and whether it was approved. This creates risk for regulated industries and SOC 2 / ISO compliance.

---

## 3. Our Solution

DeployPlatform is an internal Platform-as-a-Service (PaaS) that solves all of the above:

```
┌──────────────────────────────────────────────────────────────────┐
│                        DeployPlatform                            │
│                                                                  │
│   Developer registers app → Selects environment → One click      │
│   deploy → Automated pipeline → Approval gates → Production      │
│                                                                  │
│   ✓ Self-service          ✓ Standardized         ✓ Audited      │
│   ✓ Approval gates        ✓ Instant rollback     ✓ Visible      │
└──────────────────────────────────────────────────────────────────┘
```

Engineers interact with a simple web portal or API. Behind the scenes, the platform generates infrastructure configs, triggers CI/CD pipelines, enforces approval workflows, and tracks every deployment.

---

## 4. Platform Features

### 4.1 Application Onboarding

Engineers register applications by providing:
- Application name
- Git repository URL
- Runtime environment (Node.js, Python, Java, Go, .NET, etc.)

The platform automatically generates:
- Terraform infrastructure configurations
- Helm chart deployment templates
- CI/CD pipeline definitions
- Environment-specific variable templates

**Time to onboard a new app: under 5 minutes.**

### 4.2 Environment Management

Four standardized environments, each isolated in its own AWS VPC:

| Environment | Purpose | Deploy Method | Approval Required |
|---|---|---|---|
| Dev | Development and experimentation | Automatic | No |
| QA | Quality assurance testing | Automatic | QA team must approve before promotion |
| Staging | Pre-production validation | Automatic after QA approval | Staging team must approve before production |
| Production | Live customer traffic | Manual trigger only | Requires explicit manual approval |

### 4.3 Approval Gates

The platform enforces a strict promotion chain:

```
DEV ──→ QA ──→ STAGING ──→ PRODUCTION
         │         │            │
    QA approves  Staging     Manual
    to promote   approves    trigger +
    to staging   for prod    approval
```

- No version can reach staging without QA approval
- No version can reach production without staging approval
- Production deployment is always a deliberate, manual action — never automatic
- Approvals are recorded with who approved, when, and for which version

### 4.4 One-Click Deploy

Once an app is registered, deploying is a single action:
- Select the application
- Choose the target environment
- Specify the version
- Click deploy

The platform handles building the Docker image, pushing to the container registry, updating Kubernetes, and verifying health checks.

### 4.5 Rollback Strategies

Rollback behavior is tailored per environment:

| Environment | Rollback Allowed | Behavior |
|---|---|---|
| Dev | ✅ Yes | Instant rollback to previous version. No approval needed. |
| QA | ✅ Yes | Instant rollback to previous version. No approval needed. |
| Staging | ❌ No | Rollback not permitted. Must redeploy a fixed version through the normal pipeline (dev → QA → staging). |
| Production | ❌ No | Rollback not permitted. Must redeploy a fixed version through the full pipeline (dev → QA → staging → production). |

**Why no rollback in staging and production?**

- Forces teams to fix issues properly rather than masking them with rollbacks
- Ensures every version in staging and production has gone through the full approval chain
- Maintains a clean audit trail — every production deployment is a deliberate, tested release
- Prevents "rollback loops" where teams repeatedly roll back instead of addressing root causes

**What happens when staging or production has an issue?**

1. Team identifies the bug
2. Developer pushes a fix to the repository
3. Fix is deployed to dev → tested → promoted to QA → QA approves → deployed to staging
4. For production: staging team approves → manual production deploy triggered
5. The fix follows the same controlled pipeline as any other release

### 4.6 Deployment History & Audit Trail

Every action is recorded:
- Who registered the app
- Who triggered each deployment
- Which version was deployed to which environment
- Who approved or rejected each promotion
- Timestamps for every event
- Rollback history

This provides full traceability for compliance, incident response, and team accountability.

### 4.7 Status Dashboard

A real-time web dashboard showing:
- All registered applications
- Current deployed version per environment
- Deployment status (pending, building, deploying, deployed, failed)
- Approval queue for QA and staging gates
- Deployment history timeline
- Health check status

---

## 5. Architecture Overview

### 5.1 System Components

```
┌─────────────┐     ┌─────────────────┐     ┌──────────────────┐
│   Frontend   │────▶│   Backend API    │────▶│   PostgreSQL DB   │
│   (Next.js)  │     │   (FastAPI)      │     │   (AWS RDS)       │
└─────────────┘     └────────┬────────┘     └──────────────────┘
                             │
                    ┌────────▼────────┐
                    │  Workflow Engine  │
                    │  (GitHub Actions) │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │ Terraform │  │   Helm   │  │   ECR    │
        │ (Infra)   │  │ (Deploy) │  │ (Images) │
        └──────────┘  └──────────┘  └──────────┘
```

**Frontend** — Next.js web application providing the self-service portal, dashboard, and approval interface.

**Backend API** — Python FastAPI service handling app registration, deployment orchestration, approval workflows, and rollback logic.

**Database** — PostgreSQL on AWS RDS storing application records, deployment history, approval logs, and platform configuration.

**Workflow Engine** — GitHub Actions pipelines triggered by the API to build, test, and deploy applications.

**Infrastructure as Code** — Terraform modules managing all AWS resources. Every environment is reproducible and version-controlled.

**Deployment Layer** — Helm charts deploying containerized applications to Amazon EKS (Kubernetes).

**Container Registry** — Amazon ECR storing Docker images securely within your AWS account.

### 5.2 Request Flow

```
1. Engineer clicks "Deploy v2.1.0 to QA"
                    │
2. Frontend calls POST /api/apps/{id}/deploy
                    │
3. Backend validates:
   - App exists
   - Version is approved in previous environment (dev)
   - User has permission
                    │
4. Backend creates Deployment record (status: deploying)
                    │
5. Backend triggers GitHub Actions workflow
                    │
6. GitHub Actions:
   a. Pulls source code
   b. Builds Docker image
   c. Pushes to ECR
   d. Runs helm upgrade on target EKS cluster
   e. Verifies health check
                    │
7. Backend updates Deployment status → awaiting_approval
                    │
8. QA team reviews and approves via dashboard
                    │
9. Version is now eligible for promotion to staging
```

---

## 6. AWS Infrastructure Design

### 6.1 Architecture Diagram

*Refer to the included `aws-architecture.png` and `deployment-flow.png` diagrams.*

### 6.2 AWS Services Used

| Service | Purpose | Why This Service |
|---|---|---|
| Amazon VPC | Network isolation per environment | Each environment gets its own VPC with public and private subnets, ensuring complete network separation |
| Amazon EKS | Container orchestration | Managed Kubernetes eliminates cluster management overhead while providing production-grade container orchestration |
| Amazon RDS (PostgreSQL) | Platform database | Managed database with automated backups, encryption at rest, and multi-AZ option for production |
| Application Load Balancer | Traffic routing | Layer 7 load balancing with SSL termination, health checks, and path-based routing |
| Amazon ECR | Container image storage | Private Docker registry within your AWS account — images never leave your environment |
| AWS Secrets Manager | Credentials and config | Secure storage for database passwords, API keys, and application secrets with automatic rotation |
| Amazon Route 53 | DNS management | Domain routing for each environment (dev.app.com, qa.app.com, staging.app.com, app.com) |
| Amazon CloudWatch | Monitoring and alerting | Centralized logs, metrics, dashboards, and alarms across all environments |
| AWS IAM | Access control | Least-privilege roles per environment — dev credentials cannot access production |
| Amazon Cognito | Authentication | User authentication with SSO integration for your existing identity provider |

### 6.3 Network Design

Each environment has an identical network topology:

```
┌─────────────────────────────────────────────┐
│                    VPC                       │
│              (10.x.0.0/16)                   │
│                                             │
│  ┌─────────────────┐  ┌─────────────────┐  │
│  │  Public Subnet   │  │  Public Subnet   │  │
│  │  (AZ-a)          │  │  (AZ-b)          │  │
│  │                   │  │                   │  │
│  │  • ALB            │  │  • ALB            │  │
│  │  • NAT Gateway    │  │                   │  │
│  └─────────────────┘  └─────────────────┘  │
│                                             │
│  ┌─────────────────┐  ┌─────────────────┐  │
│  │  Private Subnet  │  │  Private Subnet  │  │
│  │  (AZ-a)          │  │  (AZ-b)          │  │
│  │                   │  │                   │  │
│  │  • EKS Nodes     │  │  • EKS Nodes     │  │
│  │  • RDS Primary   │  │  • RDS Standby   │  │
│  └─────────────────┘  └─────────────────┘  │
│                                             │
└─────────────────────────────────────────────┘
```

- Public subnets host the ALB and NAT Gateway
- Private subnets host EKS worker nodes and RDS instances
- No direct internet access to compute or database resources
- All outbound traffic routes through NAT Gateway
- Two availability zones for high availability

### 6.4 Environment Sizing

| Resource | Dev | QA | Staging | Production |
|---|---|---|---|---|
| EKS Node Count | 1 | 2 | 2 | 3 |
| EKS Node Type | t3.medium | t3.medium | t3.medium | t3.large |
| RDS Instance | db.t3.micro | db.t3.micro | db.t3.small | db.t3.medium |
| RDS Storage | 20 GB | 20 GB | 20 GB | 20 GB |
| Multi-AZ RDS | No | No | No | Yes |
| ALB | Yes | Yes | Yes | Yes |
| NAT Gateway | Yes | Yes | Yes | Yes |

Sizing is configurable. Production can be scaled up based on traffic requirements.

---

## 7. Deployment Pipeline & Workflow

### 7.1 CI/CD Pipeline (GitHub Actions)

```
┌──────────────┐
│  Developer    │
│  pushes code  │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────┐
│                    GitHub Actions                         │
│                                                          │
│  ┌──────────┐   ┌──────────┐   ┌──────────────────────┐ │
│  │  Build    │──▶│  Test    │──▶│  Push to ECR         │ │
│  │  Docker   │   │  Suite   │   │  (tagged with version)│ │
│  └──────────┘   └──────────┘   └──────────┬───────────┘ │
│                                            │             │
│                                            ▼             │
│                                 ┌──────────────────────┐ │
│                                 │  Helm Deploy to      │ │
│                                 │  Target Environment  │ │
│                                 └──────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

### 7.2 Promotion Workflow

```
Step 1: Deploy to DEV
        ↓ (automatic, no approval)
        ✅ Deployed to dev

Step 2: Promote to QA
        ↓ (automatic deployment)
        ⏸ Status: awaiting_approval
        ↓
        QA team tests the deployment
        ↓
        QA team approves via dashboard or API
        ✅ Approved in QA

Step 3: Promote to STAGING
        ↓ (automatic after QA approval)
        ⏸ Status: awaiting_approval
        ↓
        Staging team validates
        ↓
        Staging team approves
        ✅ Approved in staging

Step 4: Deploy to PRODUCTION
        ⛔ NOT automatic — requires manual trigger
        ↓
        Authorized user manually triggers production deploy
        ↓
        Production approval gate (GitHub environment protection)
        ↓
        Designated approver reviews and approves
        ↓
        ✅ Deployed to production
```

### 7.3 Rollback Strategy

```
DEV / QA — Instant Rollback
────────────────────────────
Issue detected
        ↓
Engineer clicks "Rollback"
        ↓
Platform identifies previous successful version
        ↓
Helm rollback executed immediately
        ↓
kubectl rollout status verifies health
        ↓
✅ Previous version restored in seconds
        ↓
Rollback recorded in audit log


STAGING / PRODUCTION — No Rollback (Redeploy Only)
───────────────────────────────────────────────────
Issue detected
        ↓
Developer pushes fix to repository
        ↓
Fix deployed to DEV (automatic)
        ↓
Fix promoted to QA → QA approves
        ↓
Fix promoted to STAGING → Staging approves
        ↓
Fix manually deployed to PRODUCTION (if applicable)
        ↓
✅ Issue resolved through controlled pipeline
```

---

## 8. Environment Strategy

### 8.1 Environment Purposes

**Dev**
- Used by developers for active development
- Deploys automatically on every push or manual trigger
- No approval gates — fast iteration
- May be unstable — that's expected

**QA**
- Dedicated environment for quality assurance testing
- Mirrors staging configuration
- QA team has full authority to approve or reject versions
- Rejected versions cannot proceed to staging

**Staging**
- Pre-production environment that mirrors production
- Used for final validation, performance testing, and UAT
- Must be approved before any production deployment
- Same infrastructure sizing approach as production (scaled down)

**Production**
- Live customer-facing environment
- Manual deployment only — never automatic
- Requires explicit approval from designated approvers
- Full monitoring, alerting, and logging enabled
- Rollback available at all times

### 8.2 Environment Isolation

Each environment is completely isolated:
- Separate AWS VPC (no network connectivity between environments)
- Separate EKS cluster
- Separate RDS database
- Separate IAM roles (dev credentials cannot access production)
- Separate ALB and DNS entries
- Separate Terraform state files

---

## 9. Security & Compliance

### 9.1 Network Security

- All application workloads run in private subnets with no direct internet access
- Inbound traffic flows through ALB only (ports 80/443)
- Security groups restrict traffic between tiers (ALB → EKS → RDS)
- NAT Gateway provides controlled outbound internet access
- No SSH access to any instances — all management through Kubernetes API

### 9.2 Data Security

- RDS encryption at rest enabled (AWS KMS)
- RDS encryption in transit (SSL/TLS connections enforced)
- ECR image scanning enabled for vulnerability detection
- Secrets stored in AWS Secrets Manager (never in code or environment variables)
- Database credentials managed with automatic rotation

### 9.3 Access Control

- AWS IAM roles follow least-privilege principle
- Each environment has dedicated IAM roles — no cross-environment access
- Platform authentication via Amazon Cognito with SSO integration
- GitHub Actions uses OIDC federation — no long-lived AWS credentials
- Kubernetes RBAC enforces namespace-level access control

### 9.4 Audit & Compliance

- Every deployment recorded with: who, what, when, where, and approval chain
- All API calls logged
- AWS CloudTrail enabled for infrastructure-level audit
- Approval gates enforce separation of duties (developer ≠ approver)
- Full deployment history retained for compliance reporting

### 9.5 Compliance Readiness

The platform architecture supports:
- **SOC 2 Type II** — audit trails, access controls, change management
- **ISO 27001** — information security management controls
- **HIPAA** — encryption, access logging, environment isolation
- **PCI DSS** — network segmentation, access control, audit logging

---

## 10. API Reference

### 10.1 Application Management

**Register Application**
```
POST /api/apps
Body: { "name": "my-app", "repo_url": "https://github.com/org/my-app", "runtime": "nodejs" }
Response: { "id": 1, "name": "my-app", "repo_url": "...", "runtime": "nodejs", "created_at": "..." }
```

**List Applications**
```
GET /api/apps
Response: [{ "id": 1, "name": "my-app", ... }, ...]
```

**Get Application Details**
```
GET /api/apps/{app_id}
Response: { "id": 1, "name": "my-app", "repo_url": "...", "runtime": "nodejs", "created_at": "..." }
```

### 10.2 Deployment Operations

**Deploy to Environment**
```
POST /api/apps/{app_id}/deploy
Body: { "environment": "dev", "version": "v2.1.0" }
Response: { "id": 10, "app_id": 1, "environment": "dev", "version": "v2.1.0", "status": "deployed", ... }
```

Rules enforced:
- Deploying to QA requires version to be deployed in dev
- Deploying to staging requires version to be approved in QA
- Deploying to production requires version to be approved in staging
- Production deploy is manual only

**Promote to Next Environment**
```
POST /api/apps/{app_id}/promote
Body: { "from_environment": "qa", "version": "v2.1.0" }
Response: { "id": 11, "environment": "staging", "status": "awaiting_approval", ... }
```

Note: Promotion to production is blocked — production requires explicit manual deploy.

**Approve or Reject Deployment**
```
POST /api/apps/{app_id}/approve
Body: { "approved_by": "<approver_name>", "approved": true }
Response: { "id": 10, "status": "approved", "approved_by": "<approver_name>", "approved_at": "...", ... }
```

**Rollback (Dev and QA only)**
```
POST /api/apps/{app_id}/rollback
Body: { "environment": "dev", "reason": "bug in login page" }
Response: { "id": 12, "environment": "dev", "version": "v2.0.0", "status": "deployed", "is_rollback": true, ... }
```

Note: Rollback is blocked for staging and production. Returns `400` error with message to redeploy through the pipeline instead.

**Deployment History**
```
GET /api/apps/{app_id}/deployments
Response: [{ "id": 12, "environment": "production", "version": "v2.0.0", "status": "deployed", ... }, ...]
```

---

## 11. Technology Stack

| Layer | Technology | Justification |
|---|---|---|
| Frontend | Next.js (React) | Modern, fast, SEO-friendly, large ecosystem |
| Backend API | Python FastAPI | High performance, auto-generated API docs, async support |
| Database | PostgreSQL (AWS RDS) | Reliable, ACID-compliant, managed by AWS |
| Infrastructure | Terraform | Industry standard IaC, reproducible, version-controlled |
| Container Orchestration | Amazon EKS (Kubernetes) | Managed Kubernetes, auto-scaling, self-healing |
| Deployment | Helm Charts | Kubernetes-native package management, templated configs |
| CI/CD | GitHub Actions | Integrated with source control, approval environments, free tier available |
| Container Registry | Amazon ECR | Private, secure, integrated with EKS |
| Authentication | Amazon Cognito | Managed auth with SSO/SAML/OIDC support |
| Secrets | AWS Secrets Manager | Encrypted, audited, auto-rotation |
| Monitoring | Amazon CloudWatch | Native AWS integration, logs, metrics, alarms |
| DNS | Amazon Route 53 | Managed DNS with health checks |

---

## 12. Implementation Plan

### Phase 1: Foundation (Week 1–2)

| Task | Deliverable |
|---|---|
| AWS account setup and IAM configuration | Secure base account with roles |
| Terraform modules for VPC, EKS, RDS, ALB | Reusable infrastructure modules |
| Deploy dev and QA environments | Two working environments |
| ECR repository setup | Container registry ready |
| S3 backend for Terraform state | Shared state management |

### Phase 2: Platform Core (Week 3–4)

| Task | Deliverable |
|---|---|
| Backend API development | All endpoints functional |
| Database schema and migrations | PostgreSQL tables deployed |
| GitHub Actions CI/CD pipeline | Build, push, deploy automation |
| Approval gate implementation | QA and staging gates enforced |
| Helm chart templates | Base deployment templates |

### Phase 3: Staging & Production (Week 5)

| Task | Deliverable |
|---|---|
| Deploy staging environment | Staging infrastructure live |
| Deploy production environment | Production infrastructure live |
| Production manual deploy workflow | Manual trigger with approval |
| Rollback implementation | One-click rollback working |
| Environment promotion flow | End-to-end dev → QA → staging → prod |

### Phase 4: Dashboard & Polish (Week 6)

| Task | Deliverable |
|---|---|
| Web dashboard (Next.js) | Self-service UI for engineers |
| Deployment status views | Real-time status per environment |
| Approval interface | QA/staging approval in browser |
| Deployment history views | Audit trail visible in UI |
| Cognito authentication | SSO login integrated |

### Phase 5: Onboarding & Handoff (Week 7)

| Task | Deliverable |
|---|---|
| First application onboarded | Proof of working platform |
| Team training sessions | Engineers and QA trained |
| Runbook documentation | Operational procedures documented |
| Monitoring and alerting setup | CloudWatch dashboards and alarms |
| Handoff and support transition | Platform fully operational |

**Total Timeline: 7 weeks**

### Milestone Summary

```
Week 1-2: ████████░░░░░░  Foundation — Infrastructure up
Week 3-4: ████████████░░  Core — API and pipelines working
Week 5:   █████████████░  Environments — All 4 environments live
Week 6:   ██████████████  Dashboard — UI complete
Week 7:   ██████████████  Launch — Team onboarded, live
```

---

## 13. Support & Maintenance

### Included in Platform Delivery

- Full source code and Terraform modules (you own everything)
- Documentation: architecture, API, runbooks, troubleshooting
- 2 weeks post-launch support for bug fixes and adjustments

### Ongoing Support Options

| Tier | Coverage | Response Time | Includes |
|---|---|---|---|
| Standard | Business hours (Mon–Fri) | 4 hours | Bug fixes, minor updates, Terraform module updates |
| Premium | 24/7 | 1 hour | Everything in Standard + infrastructure changes, scaling, new environment setup |
| Enterprise | 24/7 + dedicated engineer | 30 minutes | Everything in Premium + feature development, architecture reviews, quarterly health checks |

### Platform Updates

- Terraform provider updates (quarterly)
- Kubernetes version upgrades (as AWS releases new EKS versions)
- Security patches (as needed)
- Feature enhancements (based on support tier)

---

## 14. Pricing Structure

### One-Time Costs

| Item | Description |
|---|---|
| Platform Setup | Infrastructure provisioning, API development, CI/CD pipeline setup, dashboard, and initial configuration |
| First App Onboarding | Onboarding your first application end-to-end as proof of platform |
| Team Training | Training sessions for engineering, QA, and DevOps teams |

### Recurring Costs

| Item | Description |
|---|---|
| Platform Support | Monthly fee based on selected support tier |
| AWS Infrastructure | Paid directly to AWS — transparent, no markup from us |

### AWS Infrastructure Estimate

*Note: Actual costs depend on usage, region, and reserved instance commitments. Refer to the AWS Pricing Calculator for precise estimates based on your requirements.*

| Environment | Estimated Monthly Range |
|---|---|
| Dev | Lower tier — minimal compute and storage |
| QA | Lower-mid tier — moderate compute |
| Staging | Mid tier — production-like sizing |
| Production | Varies significantly based on traffic and scale |

*We help you optimize costs through right-sizing, reserved instances, and spot instances for non-production environments.*

---

## 15. Getting Started

### Step 1: Discovery Call
We assess your current deployment process, pain points, team structure, and compliance requirements. This takes 1 hour.

### Step 2: Architecture Review
We design the environment layout, sizing, and network topology for your specific needs. We present the architecture for your approval before building anything.

### Step 3: Platform Setup
We provision all AWS infrastructure and deploy the platform in your AWS account. You have full visibility throughout.

### Step 4: First App Onboarding
We onboard your first application together — from registration through production deployment — to validate the entire flow.

### Step 5: Team Training
We train your engineering, QA, and DevOps teams on using the platform, approving deployments, and handling rollbacks.

### Step 6: Go Live
Your team deploys independently with full confidence. We provide post-launch support to ensure a smooth transition.

---

## Appendix A: Diagrams

The following visual diagrams are included with this document:

1. **aws-architecture.png** — Full AWS infrastructure architecture showing all four environments with VPCs, EKS clusters, RDS instances, ALBs, and supporting services.

2. **deployment-flow.png** — Deployment pipeline flow showing the promotion path from dev through production with approval gates highlighted.

3. **aws-architecture.drawio** — Editable version of the architecture diagram. Can be opened in draw.io, diagrams.net, or imported into Lucidchart for customization.

---

## Appendix B: Database Schema

```sql
-- Environment types
CREATE TYPE environment_type AS ENUM ('dev', 'qa', 'staging', 'production');

-- Deployment statuses
CREATE TYPE deployment_status AS ENUM (
    'pending', 'building', 'deploying', 'deployed',
    'failed', 'awaiting_approval', 'approved', 'rejected'
);

-- Applications table
CREATE TABLE apps (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(255) UNIQUE NOT NULL,
    repo_url    VARCHAR(500) NOT NULL,
    runtime     VARCHAR(50) NOT NULL,
    created_at  TIMESTAMP DEFAULT NOW()
);

-- Deployments table (full audit trail)
CREATE TABLE deployments (
    id          SERIAL PRIMARY KEY,
    app_id      INTEGER REFERENCES apps(id) ON DELETE CASCADE,
    environment environment_type NOT NULL,
    version     VARCHAR(100) NOT NULL,
    status      deployment_status DEFAULT 'pending',
    approved_by VARCHAR(255),
    approved_at TIMESTAMP,
    created_at  TIMESTAMP DEFAULT NOW()
);
```

---

## Appendix C: Project Repository Structure

```
deploy-platform/
├── backend/                    # FastAPI backend API
│   ├── main.py                 # API endpoints and business logic
│   ├── models.py               # Database models
│   ├── schemas.py              # Request/response schemas
│   └── requirements.txt        # Python dependencies
├── infra/                      # Terraform infrastructure
│   ├── modules/
│   │   ├── vpc/main.tf         # VPC, subnets, gateways
│   │   ├── eks/main.tf         # EKS cluster and node groups
│   │   ├── rds/main.tf         # PostgreSQL database
│   │   └── alb/main.tf         # Application Load Balancer
│   └── environments/
│       ├── dev/main.tf         # Dev environment config
│       ├── qa/main.tf          # QA environment config
│       ├── staging/main.tf     # Staging environment config
│       └── production/main.tf  # Production environment config
├── helm/app-template/          # Helm chart templates
│   ├── Chart.yaml
│   ├── values.yaml
│   └── templates/
│       ├── deployment.yaml     # Kubernetes Deployment
│       └── service.yaml        # Kubernetes Service
├── pipelines/
│   └── .github/workflows/
│       └── deploy.yml          # GitHub Actions CI/CD pipeline
├── db/migrations/
│   └── 001_initial.sql         # Database schema
└── docs/
    ├── client-proposal.md      # This document
    ├── aws-architecture.png    # Architecture diagram
    ├── deployment-flow.png     # Deployment flow diagram
    └── aws-architecture.drawio # Editable diagram
```

---

**DeployPlatform** — Your deployment complexity, simplified.

📧 Email: <email>
📞 Phone: <phone>
🌐 Website: <website>

---

*© 2026 DeployPlatform. This document is confidential and intended for the recipient only. Do not distribute without written permission.*
