import { Request, Response, NextFunction } from 'express';

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Handle Mongo duplicate key error (code 11000)
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    res.status(409).json({
      error: `An account with this ${field} already exists`,
    });
    return;
  }

  // Handle Mongoose validation errors
  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e: any) => ({
      field: e.path,
      message: e.message,
    }));
    res.status(400).json({
      error: 'Database validation failed',
      details,
    });
    return;
  }

  // Multer errors (file too large, too many files, unexpected field)
  if (err?.name === 'MulterError') {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    const tooMany = err.code === 'LIMIT_FILE_COUNT';
    res.status(tooLarge ? 413 : 400).json({
      error: tooLarge
        ? 'File exceeds the 5 MB limit.'
        : tooMany
          ? 'Too many files in one upload (maximum 300 per batch).'
          : 'Invalid upload. Check the field name and send the files again.',
      code: tooLarge ? 'FILE_TOO_LARGE' : tooMany ? 'TOO_MANY_FILES' : 'INVALID_UPLOAD',
    });
    return;
  }

  const statusCode = err?.statusCode || 500;
  const message = err?.message || 'Internal server error';

  if (statusCode === 500 && process.env.NODE_ENV !== 'test') {
    console.error('Unhandled Server Error:', err);
  }

  res.status(statusCode).json({
    error: statusCode === 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : message,
    ...(err?.code && typeof err.code === 'string' && err.name === 'HttpError' ? { code: err.code } : {}),
    ...(process.env.NODE_ENV === 'development' ? { stack: err?.stack } : {}),
  });
};

