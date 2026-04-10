from diagrams import Diagram, Cluster, Edge
from diagrams.aws.compute import EKS, ECR
from diagrams.aws.database import RDS
from diagrams.aws.network import ALB
from diagrams.onprem.vcs import Github
from diagrams.onprem.client import Users

graph_attr = {
    "fontsize": "24",
    "bgcolor": "white",
    "pad": "0.5",
    "nodesep": "0.6",
    "ranksep": "1.0",
}

with Diagram(
    "DeployPlatform - Deployment Flow",
    filename="docs/deployment-flow",
    show=False,
    direction="LR",
    graph_attr=graph_attr,
):
    dev = Users("Developer")
    github = Github("GitHub\nActions")
    ecr = ECR("ECR\nImages")

    with Cluster("1. DEV\nAuto Deploy"):
        alb_dev = ALB("ALB")
        eks_dev = EKS("EKS Dev")
        rds_dev = RDS("RDS Dev")

    with Cluster("2. QA\nAwaits Approval"):
        alb_qa = ALB("ALB")
        eks_qa = EKS("EKS QA")
        rds_qa = RDS("RDS QA")

    with Cluster("3. STAGING\nAuto after QA Approval"):
        alb_stg = ALB("ALB")
        eks_stg = EKS("EKS Staging")
        rds_stg = RDS("RDS Staging")

    with Cluster("4. PRODUCTION\nManual Deploy Only"):
        alb_prod = ALB("ALB")
        eks_prod = EKS("EKS Prod")
        rds_prod = RDS("RDS Prod")

    dev >> github >> ecr

    ecr >> Edge(label="auto") >> eks_dev
    eks_dev >> Edge(label="promote") >> eks_qa
    eks_qa >> Edge(label="QA approves", color="orange", style="bold") >> eks_stg
    eks_stg >> Edge(label="MANUAL trigger", color="red", style="bold") >> eks_prod

    alb_dev >> eks_dev >> rds_dev
    alb_qa >> eks_qa >> rds_qa
    alb_stg >> eks_stg >> rds_stg
    alb_prod >> eks_prod >> rds_prod
