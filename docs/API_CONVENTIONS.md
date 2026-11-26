# API Conventions

All API routes live under `/api`. JSON request bodies use camelCase field names; enum values match the Prisma domain enums. Public routes return only explicitly selected fields. Private routes require the session cookie and must use `Cache-Control: private, no-store` when returning account-specific data.

## HTTP behavior

- Use standard HTTP methods and status codes. Invalid input returns 400, missing authentication 401, insufficient permission 403, missing resources 404, and stale/conflicting writes 409.
- Error responses preserve Nest's `statusCode`, `message`, and `error` shape for existing clients. Unexpected errors return a generic 500 message and are logged server-side.
- Every response carries an `x-request-id` UUID. Request logs include that ID, method, path without query parameters, response status, and elapsed milliseconds.
- Never log cookies, authorization headers, passwords, tokens, or secrets. Logs are structured JSON and redact common credential fields.
- CORS allows only the configured `WEB_ORIGIN` and credentials; the API binds to loopback for local development.

## Background work and object storage

- Queue name: `gift-notifications`. Producers use `enqueueNotification`; jobs retry up to five times with exponential backoff and retain a bounded history.
- Queue connections are configured with `REDIS_HOST` and `REDIS_PORT`; shutdown closes the queue client through Nest lifecycle hooks.
- Media objects use the S3-compatible adapter in `object-storage.ts`. Keep object keys relative and validate content/size at the upload boundary before calling it.
- Local Compose uses MinIO and creates the configured bucket at startup. Production credentials/endpoints must be supplied through deployment secrets; local defaults are for development only.
