CREATE TYPE environment_type AS ENUM ('dev', 'qa', 'staging', 'production');
CREATE TYPE deployment_status AS ENUM ('pending', 'building', 'deploying', 'deployed', 'failed', 'awaiting_approval', 'approved', 'rejected');

CREATE TABLE apps (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    repo_url VARCHAR(500) NOT NULL,
    runtime VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE deployments (
    id SERIAL PRIMARY KEY,
    app_id INTEGER REFERENCES apps(id) ON DELETE CASCADE,
    environment environment_type NOT NULL,
    version VARCHAR(100) NOT NULL,
    status deployment_status DEFAULT 'pending',
    is_rollback BOOLEAN DEFAULT FALSE,
    rolled_back_from INTEGER REFERENCES deployments(id),
    rollback_reason TEXT,
    approved_by VARCHAR(255),
    approved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_deployments_app_env ON deployments(app_id, environment);
CREATE INDEX idx_deployments_status ON deployments(status);
CREATE INDEX idx_deployments_rollback ON deployments(app_id, environment, is_rollback);
