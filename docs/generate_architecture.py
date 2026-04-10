from diagrams import Diagram, Cluster, Edge
from diagrams.aws.compute import EKS, ECR
from diagrams.aws.database import RDS
from diagrams.aws.network import VPC, ALB, Route53, NATGateway, InternetGateway
from diagrams.aws.security import Cognito, SecretsManager, IAM
from diagrams.aws.management import Cloudwatch
from diagrams.onprem.vcs import Github
from diagrams.onprem.client import Users

graph_attr = {
    "fontsize": "28",
    "bgcolor": "white",
    "pad": "0.5",
    "nodesep": "0.8",
    "ranksep": "1.2",
}

with Diagram(
    "DeployPlatform - AWS Architecture",
    filename="docs/aws-architecture",
    show=False,
    direction="TB",
    graph_attr=graph_attr,
):
    users = Users("Engineers")
    dns = Route53("Route 53\nDNS")
    auth = Cognito("Cognito\nAuth/SSO")
    github = Github("GitHub\nActions CI/CD")
    ecr = ECR("ECR\nContainer Registry")
    secrets = SecretsManager("Secrets\nManager")
    monitoring = Cloudwatch("CloudWatch\nMonitoring")
    iam = IAM("IAM\nRoles")

    with Cluster("AWS Cloud"):

        with Cluster("DEV Environment"):
            with Cluster("VPC - Dev"):
                alb_dev = ALB("ALB")
                with Cluster("Private Subnets"):
                    eks_dev = EKS("EKS\n1 node")
                    rds_dev = RDS("RDS\nPostgreSQL\nt3.micro")

        with Cluster("QA Environment"):
            with Cluster("VPC - QA"):
                alb_qa = ALB("ALB")
                with Cluster("Private Subnets"):
                    eks_qa = EKS("EKS\n2 nodes")
                    rds_qa = RDS("RDS\nPostgreSQL\nt3.micro")

        with Cluster("STAGING Environment"):
            with Cluster("VPC - Staging"):
                alb_staging = ALB("ALB")
                with Cluster("Private Subnets"):
                    eks_staging = EKS("EKS\n2 nodes")
                    rds_staging = RDS("RDS\nPostgreSQL\nt3.small")

        with Cluster("PRODUCTION Environment"):
            with Cluster("VPC - Production"):
                alb_prod = ALB("ALB")
                with Cluster("Private Subnets"):
                    eks_prod = EKS("EKS\n3 nodes")
                    rds_prod = RDS("RDS\nPostgreSQL\nt3.medium")

    # Connections
    users >> dns >> alb_prod
    users >> auth

    github >> Edge(label="build") >> ecr
    ecr >> Edge(label="deploy") >> eks_dev
    ecr >> eks_qa
    ecr >> eks_staging
    ecr >> eks_prod

    alb_dev >> eks_dev
    alb_qa >> eks_qa
    alb_staging >> eks_staging
    alb_prod >> eks_prod

    eks_dev >> rds_dev
    eks_qa >> rds_qa
    eks_staging >> rds_staging
    eks_prod >> rds_prod

    eks_prod >> monitoring
    eks_prod >> secrets
    iam >> eks_prod
