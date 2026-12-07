import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import Busboy from 'busboy';
import { pipeline } from 'node:stream/promises';
import { MAX_UPLOAD_BYTES } from '../constants/uploads.js';
import { fail } from '../utils/errors.js';

export function createUploadMiddleware(uploadDirectory) {
  const stagingDirectory = path.join(path.resolve(uploadDirectory), '.staging');

  return async function parseUpload(req, res, next) {
    try {
      await mkdir(stagingDirectory, { recursive: true, mode: 0o700 });
    } catch (error) {
      return next(error);
    }

    let parser;
    try {
      parser = Busboy({
        headers: req.headers,
        limits: { fileSize: MAX_UPLOAD_BYTES + 1, files: 1, fields: 0 },
      });
    } catch {
      return next(fail(400, 'Invalid multipart upload'));
    }

    let parseError = null;
    let fileCount = 0;
    const stagedPaths = [];
    const fileWrites = [];

    parser.on('file', (fieldName, stream, info) => {
      fileCount += 1;
      if (fieldName !== 'file' || fileCount > 1) {
        parseError ||= fail(400, 'Upload must contain one file field named file');
        stream.resume();
        return;
      }

      const filePath = path.join(stagingDirectory, `${randomUUID()}.upload`);
      stagedPaths.push(filePath);
      let size = 0;
      stream.on('data', (chunk) => {
        size += chunk.length;
      });
      stream.on('limit', () => {
        parseError ||= fail(413, 'File must not exceed 5 MB');
      });

      fileWrites.push(
        pipeline(stream, createWriteStream(filePath, { flags: 'wx', mode: 0o600 }))
          .then(() => {
            if (!stream.truncated) {
              req.file = {
                path: filePath,
                size,
                mimetype: info.mimeType,
                originalname: info.filename,
              };
            }
          })
          .catch((error) => {
            parseError ||= error;
          }),
      );
    });
    parser.on('field', () => {
      parseError ||= fail(400, 'Upload must contain only a file field');
    });
    parser.on('filesLimit', () => {
      parseError ||= fail(400, 'Upload must contain one file');
    });
    parser.on('fieldsLimit', () => {
      parseError ||= fail(400, 'Upload must contain only a file field');
    });
    parser.on('error', () => {
      parseError ||= fail(400, 'Invalid multipart upload');
    });
    parser.on('close', async () => {
      await Promise.all(fileWrites);
      if (!parseError && !req.file) parseError = fail(400, 'A file is required');
      if (parseError) {
        try {
          await Promise.all(stagedPaths.map((filePath) => unlink(filePath).catch((error) => {
            if (error.code !== 'ENOENT') throw error;
          })));
        } catch (error) {
          return next(error);
        }
        return next(parseError);
      }
      return next();
    });

    req.pipe(parser);
  };
}
