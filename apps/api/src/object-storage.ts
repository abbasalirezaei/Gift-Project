import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const bucket = process.env.S3_BUCKET;

export const objectStorage = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? 'us-east-1',
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
  credentials: process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
    ? { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY }
    : undefined,
});

export async function storeObject(key: string, body: Uint8Array, contentType: string) {
  if (!bucket) throw new Error('S3_BUCKET is required before storing media');
  if (!key || key.startsWith('/') || key.split('/').includes('..')) throw new Error('Object key must be a safe relative path');
  await objectStorage.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
  return { bucket, key };
}

export async function uploadObjectUrl(key: string, contentType: string, length: number, checksum: string) {
  if (!bucket) throw new Error('S3_BUCKET is required before uploading media');
  const command = new PutObjectCommand({
    Bucket: bucket, Key: key, ContentLength: length, ContentType: contentType, ChecksumSHA256: checksum,
  });
  return getSignedUrl(objectStorage, command, {
    expiresIn: 300,
    signableHeaders: new Set(['content-type', 'content-length']),
    unhoistableHeaders: new Set(['x-amz-checksum-sha256']),
  });
}

export async function readUpload(key: string, length: number) {
  if (!bucket) throw new Error('S3_BUCKET is required before reading media');
  const result = await objectStorage.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!result.Body) return null;
  const body = result.Body as NodeJS.ReadableStream & AsyncIterable<Uint8Array> & { destroy(): void };
  if (result.ContentLength !== length) {
    body.destroy();
    return null;
  }
  const pieces: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of body) {
    total += chunk.byteLength;
    if (total > length) return null;
    pieces.push(chunk);
  }
  return total === length ? Buffer.concat(pieces, total) : null;
}

export async function downloadObjectUrl(key: string, contentType: string) {
  if (!bucket) throw new Error('S3_BUCKET is required before reading media');
  return getSignedUrl(objectStorage, new GetObjectCommand({
    Bucket: bucket, Key: key, ResponseContentType: contentType,
  }), { expiresIn: 60 });
}
