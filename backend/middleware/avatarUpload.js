const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function getBoundary(contentType) {
  if (typeof contentType !== 'string') return null;
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  return match ? (match[1] || match[2] || '').trim() : null;
}

function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) return null;

  // JPEG: FF D8 FF
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

function parseMultipartSingleFile(bodyBuffer, boundary) {
  const boundaryBuffer = Buffer.from(`--${boundary}`);
  const parts = [];
  let start = 0;

  while (start < bodyBuffer.length) {
    const boundaryIndex = bodyBuffer.indexOf(boundaryBuffer, start);
    if (boundaryIndex === -1) break;

    let partStart = boundaryIndex + boundaryBuffer.length;
    // End boundary (--boundary--)
    if (bodyBuffer.slice(partStart, partStart + 2).toString() === '--') break;

    // Skip CRLF after boundary
    if (bodyBuffer.slice(partStart, partStart + 2).toString() === '\r\n') {
      partStart += 2;
    } else if (bodyBuffer.slice(partStart, partStart + 1).toString() === '\n') {
      partStart += 1;
    }

    const nextBoundaryIndex = bodyBuffer.indexOf(boundaryBuffer, partStart);
    if (nextBoundaryIndex === -1) break;

    let partEnd = nextBoundaryIndex;
    // Trim trailing CRLF before next boundary
    if (bodyBuffer.slice(partEnd - 2, partEnd).toString() === '\r\n') {
      partEnd -= 2;
    } else if (bodyBuffer.slice(partEnd - 1, partEnd).toString() === '\n') {
      partEnd -= 1;
    }

    parts.push(bodyBuffer.slice(partStart, partEnd));
    start = nextBoundaryIndex;
  }

  for (const part of parts) {
    const headerEnd = part.indexOf('\r\n\r\n');
    const headerSeparatorLength = headerEnd !== -1 ? 4 : (part.indexOf('\n\n') !== -1 ? 2 : -1);
    const actualHeaderEnd = headerEnd !== -1 ? headerEnd : part.indexOf('\n\n');
    if (actualHeaderEnd === -1) continue;

    const headersText = part.slice(0, actualHeaderEnd).toString('utf8');
    const content = part.slice(actualHeaderEnd + headerSeparatorLength);
    const nameMatch = headersText.match(/name="([^"]+)"/i);
    const filenameMatch = headersText.match(/filename="([^"]*)"/i);
    const typeMatch = headersText.match(/content-type:\s*([^\r\n;]+)/i);

    if (!nameMatch) continue;
    const fieldName = nameMatch[1];
    if (!['avatar', 'image', 'profilePicture'].includes(fieldName)) continue;

    return {
      fieldName,
      originalname: filenameMatch ? filenameMatch[1] : 'upload',
      mimetype: typeMatch ? typeMatch[1].trim().toLowerCase() : '',
      buffer: content,
      size: content.length,
    };
  }

  return null;
}

function avatarUpload(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return res.status(400).json({
      success: false,
      message: 'Please upload an image file using multipart/form-data.',
    });
  }

  const boundary = getBoundary(contentType);
  if (!boundary) {
    return res.status(400).json({
      success: false,
      message: 'Invalid image upload request.',
    });
  }

  const chunks = [];
  let totalBytes = 0;
  let tooLarge = false;

  req.on('data', (chunk) => {
    if (tooLarge) return;
    totalBytes += chunk.length;
    // Allow small multipart overhead over the image limit.
    if (totalBytes > MAX_AVATAR_SIZE_BYTES + 1024 * 1024) {
      tooLarge = true;
      return;
    }
    chunks.push(chunk);
  });

  req.on('error', () => {
    if (!res.headersSent) {
      res.status(400).json({
        success: false,
        message: 'Could not read the uploaded image.',
      });
    }
  });

  req.on('end', () => {
    if (tooLarge) {
      return res.status(413).json({
        success: false,
        message: 'Image size must be 5MB or less.',
      });
    }

    const bodyBuffer = Buffer.concat(chunks);
    const file = parseMultipartSingleFile(bodyBuffer, boundary);

    if (!file || !file.buffer || file.size === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select an image file to upload.',
      });
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      return res.status(413).json({
        success: false,
        message: 'Image size must be 5MB or less.',
      });
    }

    const detectedMime = detectImageMime(file.buffer);
    const declaredMime = (file.mimetype || '').toLowerCase();

    if (!detectedMime || !ALLOWED_IMAGE_TYPES.has(detectedMime)) {
      return res.status(400).json({
        success: false,
        message: 'Only JPG, JPEG, PNG, and WEBP images are allowed.',
      });
    }

    // If a content-type was provided, it must be compatible with detected bytes.
    if (declaredMime && declaredMime !== detectedMime && !(declaredMime === 'image/jpg' && detectedMime === 'image/jpeg')) {
      return res.status(400).json({
        success: false,
        message: 'The uploaded file type does not match the image content.',
      });
    }

    req.file = {
      ...file,
      mimetype: detectedMime,
      size: file.size,
    };

    next();
  });
}

module.exports = avatarUpload;
module.exports.MAX_AVATAR_SIZE_BYTES = MAX_AVATAR_SIZE_BYTES;
