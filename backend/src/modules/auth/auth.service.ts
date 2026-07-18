import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import jwt from 'jsonwebtoken';
import type { AuthUserDTO } from '@finance/shared';
import { db } from '../../db/client';
import { familyMembers, users } from '../../db/schema';
import { config } from '../../config';
import { AppError } from '../../utils/AppError';

interface JwtPayload {
  userId: number;
  familyMemberId: number;
}

export function hasAnyUser(): boolean {
  const row = db.select({ id: users.id }).from(users).limit(1).all();
  return row.length > 0;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '30d' });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, config.jwtSecret) as JwtPayload;
}

function toAuthUserDTO(user: typeof users.$inferSelect, member: typeof familyMembers.$inferSelect): AuthUserDTO {
  return {
    userId: user.id,
    username: user.username,
    familyMemberId: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    avatar: member.avatar,
  };
}

export function bootstrap(input: {
  firstName: string;
  lastName: string;
  username: string;
  password: string;
}): AuthUserDTO {
  if (hasAnyUser()) {
    throw AppError.conflict('Setup has already been completed');
  }

  const member = db
    .insert(familyMembers)
    .values({ firstName: input.firstName, lastName: input.lastName })
    .returning()
    .get();

  const passwordHash = bcrypt.hashSync(input.password, 10);
  const user = db
    .insert(users)
    .values({ familyMemberId: member.id, username: input.username, passwordHash })
    .returning()
    .get();

  return toAuthUserDTO(user, member);
}

export function login(username: string, password: string): AuthUserDTO {
  const user = db.select().from(users).where(eq(users.username, username)).get();
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    throw AppError.unauthorized('Invalid username or password');
  }

  const member = db
    .select()
    .from(familyMembers)
    .where(eq(familyMembers.id, user.familyMemberId))
    .get();
  if (!member) {
    throw AppError.unauthorized('Invalid username or password');
  }

  db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id)).run();

  return toAuthUserDTO(user, member);
}

export function getAuthUser(userId: number): AuthUserDTO {
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) {
    throw AppError.unauthorized();
  }
  const member = db
    .select()
    .from(familyMembers)
    .where(eq(familyMembers.id, user.familyMemberId))
    .get();
  if (!member) {
    throw AppError.unauthorized();
  }
  return toAuthUserDTO(user, member);
}
