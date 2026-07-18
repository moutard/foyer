import { Router } from 'express';
import { z } from 'zod';
import type { CreateFamilyMemberInput, Currency, UpdateFamilyMemberInput } from '@finance/shared';
import { AVATAR_KEYS, CURRENCIES } from '@finance/shared';
import { requireAuth } from '../../middleware/requireAuth';
import { asyncHandler } from '../../utils/asyncHandler';
import * as familyMembersService from './familyMembers.service';

const avatarSchema = z.enum(AVATAR_KEYS).nullish();
const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
  .nullish();
const currencySchema = z.enum(CURRENCIES as [Currency, ...Currency[]]).nullish();

export const familyMembersRouter = Router();
familyMembersRouter.use(requireAuth);

familyMembersRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(familyMembersService.listFamilyMembers());
  }),
);

const createSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  avatar: avatarSchema,
  dateOfBirth: isoDateSchema,
  annualSalaryCents: z.number().int().nonnegative().nullish(),
  salaryCurrency: currencySchema,
});

familyMembersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const input = createSchema.parse(req.body) as CreateFamilyMemberInput;
    res.status(201).json(familyMembersService.createFamilyMember(input));
  }),
);

const updateSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  avatar: avatarSchema,
  dateOfBirth: isoDateSchema,
  annualSalaryCents: z.number().int().nonnegative().nullish(),
  salaryCurrency: currencySchema,
});

familyMembersRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const input = updateSchema.parse(req.body) as UpdateFamilyMemberInput;
    res.json(familyMembersService.updateFamilyMember(Number(req.params.id), input));
  }),
);

familyMembersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    familyMembersService.deleteFamilyMember(Number(req.params.id));
    res.status(204).send();
  }),
);

const credentialsSchema = z.object({
  username: z.string().min(3),
  password: z.string().min(8),
});

familyMembersRouter.post(
  '/:id/credentials',
  asyncHandler(async (req, res) => {
    const input = credentialsSchema.parse(req.body);
    res.status(201).json(familyMembersService.attachCredentials(Number(req.params.id), input));
  }),
);
