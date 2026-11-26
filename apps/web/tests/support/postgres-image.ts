// The PostgreSQL image that the integration and E2E test levels start with Testcontainers.
// Keep in step with compose.yaml and the CI service image (ADR-0001).
export const POSTGRES_IMAGE = "postgres:18.7";
