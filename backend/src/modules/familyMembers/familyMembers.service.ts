import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import type { CreateFamilyMemberInput, FamilyMemberDTO, UpdateFamilyMemberInput } from '@finance/shared';
import { db } from '../../db/client';
import { familyMembers, users } from '../../db/schema';
import { AppError } from '../../utils/AppError';

function toDTO(member: typeof familyMembers.$inferSelect, hasLogin: boolean): FamilyMemberDTO {
  return {
    id: member.id,
    firstName: member.firstName,
    lastName: member.lastName,
    avatar: member.avatar,
    dateOfBirth: member.dateOfBirth,
    annualSalaryCents: member.annualSalaryCents,
    salaryCurrency: member.salaryCurrency,
    hasLogin,
    createdAt: member.createdAt.toISOString(),
  };
}

export function listFamilyMembers(): FamilyMemberDTO[] {
  const members = db.select().from(familyMembers).all();
  const usersWithLogin = new Set(db.select({ familyMemberId: users.familyMemberId }).from(users).all().map((u) => u.familyMemberId));
  return members.map((m) => toDTO(m, usersWithLogin.has(m.id)));
}

export function getFamilyMemberOrThrow(id: number): typeof familyMembers.$inferSelect {
  const member = db.select().from(familyMembers).where(eq(familyMembers.id, id)).get();
  if (!member) {
    throw AppError.notFound('Family member not found');
  }
  return member;
}

export function createFamilyMember(input: CreateFamilyMemberInput): FamilyMemberDTO {
  const member = db.insert(familyMembers).values(input).returning().get();
  return toDTO(member, false);
}

export function updateFamilyMember(id: number, input: UpdateFamilyMemberInput): FamilyMemberDTO {
  getFamilyMemberOrThrow(id);
  const member = db.update(familyMembers).set(input).where(eq(familyMembers.id, id)).returning().get();
  const hasLogin = !!db.select().from(users).where(eq(users.familyMemberId, id)).get();
  return toDTO(member, hasLogin);
}

export function deleteFamilyMember(id: number): void {
  getFamilyMemberOrThrow(id);
  db.delete(familyMembers).where(eq(familyMembers.id, id)).run();
}

export function attachCredentials(
  familyMemberId: number,
  input: { username: string; password: string },
): FamilyMemberDTO {
  const member = getFamilyMemberOrThrow(familyMemberId);
  const existing = db.select().from(users).where(eq(users.familyMemberId, familyMemberId)).get();
  if (existing) {
    throw AppError.conflict('This family member already has login credentials');
  }
  const passwordHash = bcrypt.hashSync(input.password, 10);
  db.insert(users).values({ familyMemberId, username: input.username, passwordHash }).run();
  return toDTO(member, true);
}
