FROM golang:1.24-alpine AS build
# RELEASE.2025-10-15T17-29-55Z, pinned to its upstream commit.
RUN --mount=type=cache,target=/go/pkg/mod --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 go install -p=4 github.com/minio/minio@v0.0.0-20251015172955-9e49d5e7a648

FROM alpine:3.22
RUN apk add --no-cache ca-certificates && mkdir /data && chown 65534:65534 /data
COPY --from=build /go/bin/minio /usr/local/bin/minio
USER 65534:65534
ENTRYPOINT ["/usr/local/bin/minio"]
