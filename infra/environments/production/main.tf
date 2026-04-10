terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
  backend "s3" {
    bucket = "deploy-platform-tfstate"
    key    = "production/terraform.tfstate"
    region = "us-east-1"
  }
}

provider "aws" { region = "us-east-1" }

locals {
  project = "deploy-platform"
  env     = "production"
}

module "vpc" {
  source  = "../../modules/vpc"
  project = local.project
  env     = local.env
}

module "eks" {
  source             = "../../modules/eks"
  project            = local.project
  env                = local.env
  vpc_id             = module.vpc.vpc_id
  subnet_ids         = module.vpc.private_subnet_ids
  node_instance_type = "t3.large"
  desired_nodes      = 3
}

module "rds" {
  source         = "../../modules/rds"
  project        = local.project
  env            = local.env
  vpc_id         = module.vpc.vpc_id
  subnet_ids     = module.vpc.private_subnet_ids
  instance_class = "db.t3.medium"
}

module "alb" {
  source     = "../../modules/alb"
  project    = local.project
  env        = local.env
  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.public_subnet_ids
}
