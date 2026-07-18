import { Router } from 'express';
import { z } from 'zod';
import type { Response } from 'express';
import { config } from '../../config';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as authService from './auth.service';

export const authRouter = Router();

function setAuthCookie(res: Response, token: string) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: config.cookieMaxAgeMs,
  });
}

authRouter.get(
  '/status',
  asyncHandler(async (_req, res) => {
    res.json({ needsBootstrap: !authService.hasAnyUser() });
  }),
);

const bootstrapSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  username: z.string().min(3),
  password: z.string().min(8),
});

authRouter.post(
  '/bootstrap',
  asyncHandler(async (req, res) => {
    const input = bootstrapSchema.parse(req.body);
    const authUser = authService.bootstrap(input);
    const token = authService.signToken({
      userId: authUser.userId,
      familyMemberId: authUser.familyMemberId,
    });
    setAuthCookie(res, token);
    res.status(201).json(authUser);
  }),
);

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const authUser = authService.login(input.username, input.password);
    const token = authService.signToken({
      userId: authUser.userId,
      familyMemberId: authUser.familyMemberId,
    });
    setAuthCookie(res, token);
    res.json(authUser);
  }),
);

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(config.cookieName);
  res.status(204).send();
});

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const authUser = authService.getAuthUser(req.user!.userId);
    res.json(authUser);
  }),
);
