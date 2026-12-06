import { randomUUID } from 'node:crypto';
import { chmod, mkdir, open, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fail } from '../utils/errors.js';
import { MAX_UPLOAD_BYTES, UPLOAD_PURPOSES } from '../constants/uploads.js';
import { isWithinProviderRequestRadius } from './location.service.js';

const FILE_TYPES = {
  'image/jpeg': { extension: '.jpg', signature: Buffer.from([0xff, 0xd8, 0xff]) },
  'image/png': { extension: '.png', signature: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  'application/pdf': { extension: '.pdf', signature: Buffer.from('%PDF-') },
};

const PURPOSE_TYPES = {
  [UPLOAD_PURPOSES.REQUEST_PHOTO]: ['image/jpeg', 'image/png'],
  [UPLOAD_PURPOSES.PORTFOLIO]: ['image/jpeg', 'image/png'],
  [UPLOAD_PURPOSES.VERIFICATION_EVIDENCE]: ['image/jpeg', 'image/png', 'application/pdf'],
};

function detectMediaType(buffer) {
  for (const [mediaType, { signature }] of Object.entries(FILE_TYPES)) {
    if (buffer.subarray(0, signature.length).equals(signature)) return mediaType;
  }
  return null;
}

async function detectFileType(filePath) {
  const handle = await open(filePath, 'r');
  try {
    const signature = Buffer.alloc(8);
    const { bytesRead } = await handle.read(signature, 0, signature.length, 0);
    return detectMediaType(signature.subarray(0, bytesRead));
  } finally {
    await handle.close();
  }
}

function hasParticipant(user, request, provider) {
  if (!user || user.role !== 'PROVIDER' || !provider) return false;
  return (
    request.booking?.providerId === String(provider._id) ||
    (
      provider.verificationStatus === 'APPROVED' &&
      ['OPEN', 'QUOTED'].includes(request.status) &&
      Array.isArray(provider.categoryIds) &&
      provider.categoryIds.includes(request.categoryId) &&
        isWithinProviderRequestRadius(request.location, provider.location)
    )
  );
}

export function createUploadService({
  uploadRepository,
  providerRepository,
  requestRepository,
  uploadDirectory = path.resolve('private-uploads'),
}) {
  const baseDirectory = path.resolve(uploadDirectory);

  async function store(user, purpose, file) {
    const sourcePath = file?.path;
    let storedPath;
    try {
      if (!PURPOSE_TYPES[purpose]) throw fail(400, 'Invalid upload purpose');
      if (!sourcePath || !Number.isFinite(file.size)) throw fail(400, 'A file is required');
      if (file.size < 1) throw fail(400, 'A file is required');
      if (file.size > MAX_UPLOAD_BYTES) throw fail(413, 'File must not exceed 5 MB');

      await chmod(sourcePath, 0o600);
      const contentType = await detectFileType(sourcePath);
      if (!contentType || !PURPOSE_TYPES[purpose].includes(contentType)) {
        throw fail(400, 'File content must match an allowed JPG, PNG, or PDF type for this upload');
      }

      const { extension } = FILE_TYPES[contentType];
      const storageFilename = `${randomUUID()}${extension}`;
      storedPath = path.join(baseDirectory, storageFilename);
      await mkdir(baseDirectory, { recursive: true, mode: 0o700 });
      await rename(sourcePath, storedPath);
      const metadata = await uploadRepository.insert({
        ownerUserId: String(user._id),
        purpose,
        contentType,
        storageFilename,
        size: file.size,
        createdAt: new Date(),
      });
      return {
        id: String(metadata._id),
        url: `/api/uploads/${metadata._id}`,
        purpose: metadata.purpose,
        contentType: metadata.contentType,
        size: metadata.size,
        createdAt: metadata.createdAt,
      };
    } catch (error) {
      const cleanupPath = storedPath || sourcePath;
      if (cleanupPath) {
        try {
          await unlink(cleanupPath);
        } catch (cleanupError) {
          if (cleanupError.code !== 'ENOENT') {
            console.error(JSON.stringify({
              event: 'UPLOAD_FILE_CLEANUP_FAILED',
              error: cleanupError?.name || 'Error',
            }));
          }
        }
      }
      throw error;
    }
  }

  async function getFile(user, id) {
    const media = await uploadRepository.findById(id);
    if (!media) throw fail(404, 'File not found');
    if (
      typeof media.storageFilename !== 'string' ||
      !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}\.(?:jpg|png|pdf)$/.test(media.storageFilename) ||
      !PURPOSE_TYPES[media.purpose]?.includes(media.contentType)
    ) {
      throw fail(500, 'Stored file metadata is invalid');
    }
    const url = `/api/uploads/${String(media._id)}`;
    let allowed = user?.role === 'ADMIN' || user?._id && String(user._id) === media.ownerUserId;

    if (media.purpose === UPLOAD_PURPOSES.PORTFOLIO && !allowed) {
      allowed = Boolean(await providerRepository.findApprovedWithPortfolioUrl(url));
    } else if (media.purpose === UPLOAD_PURPOSES.REQUEST_PHOTO && !allowed) {
      if (user?.role === 'PROVIDER') {
        const [request, provider] = await Promise.all([
          requestRepository.findByPhotoUrl(url),
          providerRepository.findByUserId(user._id),
        ]);
        allowed = Boolean(request && hasParticipant(user, request, provider));
      }
    } else if (media.purpose === UPLOAD_PURPOSES.VERIFICATION_EVIDENCE && !allowed) {
      allowed = user?.role === 'PROVIDER' && String(user._id) === media.ownerUserId;
    }

    if (!allowed) throw fail(403, 'You cannot access this file');
    return {
      path: path.join(baseDirectory, media.storageFilename),
      contentType: media.contentType,
      isPrivate: media.purpose !== UPLOAD_PURPOSES.PORTFOLIO,
      download: media.contentType === 'application/pdf',
    };
  }

  return { store, getFile };
}
