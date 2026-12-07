# Local MinIO acceptance test

This image is for isolated loopback testing. It builds MinIO Community Edition from the commit for `RELEASE.2025-10-15T17-29-55Z`.

Build it with `docker build -t gift-minio-test:source infra/minio-test`. Run the resulting image with `server /data`, a private bucket, and a loopback port mapping. Provide test-only root credentials through `MINIO_ROOT_USER` and `MINIO_ROOT_PASSWORD`.

The test needs a disposable local PostgreSQL database named `gift_stage_b`, the current migrations, and Chrome. Export these settings in the same shell before running the test.

| Variable | Test value |
|---|---|
| `DATABASE_URL` | Connection URL for the local fixture database on `127.0.0.1` |
| `S3_ENDPOINT` | MinIO HTTP endpoint on `127.0.0.1` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Credentials for the isolated container |
| `S3_BUCKET` | A new bucket name beginning with `gift-media-test-` |
| `S3_FORCE_PATH_STYLE` | `true` |

Run `pnpm db:migrate` against the fixture, then `pnpm --filter @gift/shared build` and `pnpm --filter @gift/api build`. Run the acceptance test with `node --test apps/api/test/minio.local.cjs`. It creates a test bucket and verifies browser CORS, the signed upload, owner-only completion and retrieval, downloaded bytes, and soft deletion. The test retains the fixture data for inspection.
