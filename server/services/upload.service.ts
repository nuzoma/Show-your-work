import type { Request, Response } from 'express';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { UPLOAD_IMAGE_TYPES, UPLOAD_MAX_BYTES } from '../config/env.js';
import { requireActor } from '../middleware/auth.js';
import { HttpError } from '../utils/HttpError.js';

/** Where uploaded project images go in the Blob store. */
const UPLOAD_PREFIX = 'projects/';

/** Runs the requireActor middleware and turns its result into a promise. */
function checkActor(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    requireActor(req, res, (err?: unknown) => (err ? reject(err) : resolve()));
  });
}

/**
 * Client uploads to Vercel Blob. The browser asks this route for a short-lived
 * client token, then sends the file straight to Blob, so the image never
 * passes through the function (whose request bodies are capped at 4.5 MB).
 *
 * The token is only issued to a signed-in user, for JPEG, PNG or WebP up to
 * 5 MB under projects/. onUploadCompleted is not used: Blob can't call back to
 * localhost, and the client sends the returned URL with the project instead.
 */
export async function handleImageUpload(
  req: Request,
  res: Response
): Promise<{ type: string; clientToken?: string }> {
  // The store's read-write token signs short-lived client tokens; it never leaves the server.
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new HttpError(503, 'Image uploads are not configured on this server.');
  }
  const body = req.body as HandleUploadBody | undefined;
  if (body?.type !== 'blob.generate-client-token') {
    throw new HttpError(400, 'Unsupported upload request.');
  }

  return handleUpload({
    token,
    body,
    request: req,
    onBeforeGenerateToken: async (pathname) => {
      await checkActor(req, res);
      // Uploads need a real account, even while the legacy flag is on.
      if (!req.user) {
        throw new HttpError(401, 'Please sign in to upload images.');
      }
      if (!pathname.startsWith(UPLOAD_PREFIX) || pathname.includes('..')) {
        throw new HttpError(400, `Upload path must start with ${UPLOAD_PREFIX}.`);
      }
      return {
        allowedContentTypes: UPLOAD_IMAGE_TYPES,
        maximumSizeInBytes: UPLOAD_MAX_BYTES,
        addRandomSuffix: true,
        tokenPayload: JSON.stringify({ userId: req.user.id }),
      };
    },
  });
}
