import type { NextFunction, Request, Response } from 'express';
import { config } from '../config';
import { verifyToken } from '../modules/auth/auth.service';
import { AppError } from '../utils/AppError';

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[config.cookieName];
  if (!token) {
    next(AppError.unauthorized());
    return;
  }
  try {
    const payload = verifyToken(token);
    req.user = { userId: payload.userId, familyMemberId: payload.familyMemberId };
    next();
  } catch {
    next(AppError.unauthorized());
  }
}
