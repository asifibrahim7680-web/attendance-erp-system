import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { departments, users } from '../db/schema.ts';

export type UserRole = 'super_admin' | 'hod' | 'faculty' | 'student' | 'parent';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  initials: string;
  role: UserRole;
  departmentId: number | null;
  departmentCode: string | null;
  departmentName: string | null;
  facultyCode: string | null;
  rollNo: string | null;
  designation: string | null;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUserRecord;
}

const VALID_ROLES = new Set<UserRole>(['super_admin', 'hod', 'faculty', 'student', 'parent']);

function computeInitials(name: string): string {
  const cleaned = name.replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Ms\.)\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function normalizeRole(input: string): UserRole {
  if (VALID_ROLES.has(input as UserRole)) {
    return input as UserRole;
  }
  return 'student';
}

export async function syncFirebaseUser(decoded: DecodedIdToken): Promise<DbUserRecord> {
  const email = (decoded.email ?? '').toLowerCase().trim();
  const displayName = decoded.name?.trim() || email.split('@')[0] || 'Institution Member';
  const initials = computeInitials(displayName);

  // Check if this is the configured bootstrap Super Admin email (never self-assigned from client payload)
  const adminEmails = (process.env['ADMIN_EMAILS'] ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  try {
    const existingByUid = await db
      .select()
      .from(users)
      .where(eq(users.uid, decoded.uid))
      .limit(1);

    let userId: number;

    if (existingByUid.length > 0) {
      userId = existingByUid[0].id;
      await db
        .update(users)
        .set({
          email: email || existingByUid[0].email,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
    } else {
      // Check if an account was pre-provisioned by institutional email
      const existingByEmail = email
        ? await db.select().from(users).where(eq(users.email, email)).limit(1)
        : [];

      if (existingByEmail.length > 0) {
        userId = existingByEmail[0].id;
        await db
          .update(users)
          .set({
            uid: decoded.uid,
            updatedAt: new Date(),
          })
          .where(eq(users.id, userId));
      } else {
        // Count existing users: very first authenticated user or listed ADMIN_EMAILS becomes super_admin
        // All subsequent unknown users strictly default to lowest privilege ('student').
        const anyExisting = await db.select({ id: users.id }).from(users).limit(1);
        const isFirstUser = anyExisting.length === 0;
        const assignedRole: UserRole =
          isFirstUser || adminEmails.includes(email) ? 'super_admin' : 'student';

        const [cseDept] = await db
          .select({ id: departments.id })
          .from(departments)
          .where(eq(departments.code, 'CSE'))
          .limit(1);

        const inserted = await db
          .insert(users)
          .values({
            uid: decoded.uid,
            email: email || `${decoded.uid}@sxiet.edu`,
            fullName: displayName,
            initials,
            role: assignedRole,
            departmentId: cseDept?.id ?? null,
            designation:
              assignedRole === 'super_admin'
                ? 'Principal & ERP Administrator'
                : 'Institutional Member',
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: { updatedAt: new Date() },
          })
          .returning();

        userId = inserted[0].id;
      }
    }

    const joined = await db
      .select({
        id: users.id,
        uid: users.uid,
        email: users.email,
        fullName: users.fullName,
        initials: users.initials,
        role: users.role,
        departmentId: users.departmentId,
        departmentCode: departments.code,
        departmentName: departments.name,
        facultyCode: users.facultyCode,
        rollNo: users.rollNo,
        designation: users.designation,
        isActive: users.isActive,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .where(eq(users.id, userId))
      .limit(1);

    const row = joined[0];
    return {
      ...row,
      role: normalizeRole(row.role),
    };
  } catch (error) {
    console.error('Database user synchronization failed:', error);
    throw new Error('Failed to load user profile. Please try again later.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
    if (!req.dbUser.isActive) {
      res.status(403).json({ error: 'Forbidden: Account is deactivated' });
      return;
    }
    next();
  } catch (error) {
    console.error('Authentication check failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session' });
  }
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!allowedRoles.includes(req.dbUser.role)) {
      res.status(403).json({
        error: `Forbidden: This action requires one of these roles: ${allowedRoles.join(', ')}`,
      });
      return;
    }
    next();
  };
};
