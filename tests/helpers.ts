/** Shared by the test files. Calls the real API against the runner's throwaway database */
/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from 'node:assert/strict';
import { after } from 'node:test';
import { sign } from 'hono/jwt';
import app from '@/server';
import { env } from '@/server/env';
import { db, poolEnd } from '@/server/databases/client';
import { PermissionsTable, RolePermissionTable, RolesTable, RoleUserTable, UsersTable } from '@/server/databases/schemas';
import dayjs, { todayIn, TZ_WIB } from '@/libs/dayjs';

// Never run against anything but the database the runner created
assert.ok(process.env.TEST_DATABASE_PORT && process.env.DB_PORT === process.env.TEST_DATABASE_PORT, 'Run tests with `npm test`');
assert.equal(process.env.DB_PROVIDER, 'local');

// The API logs every rejected request; tests reject plenty on purpose
if (!process.env.TEST_VERBOSE) console.error = () => {};

after(() => poolEnd());

export type TUser = { id: string; role: string | null };

let adminId: string | undefined;

async function admin(): Promise<TUser> {
	adminId ??= (await db.query.UsersTable.findFirst())!.id;

	return { id: adminId, role: 'admin' };
}

export async function call(method: string, path: string, body?: unknown, user?: TUser, headers?: Record<string, string>) {
	const { id, role } = user ?? (await admin());
	const token = await sign({ auid: id, aurl: role, exp: Math.floor(Date.now() / 1000) + 600 }, env.APP_KEY, 'HS256');
	const res = await app.request(`http://localhost/api/v1${path}`, {
		method,
		headers: { 'x-device': 'external', authorization: `Bearer ${token}`, 'content-type': 'application/json', origin: env.NEXT_PUBLIC_APP_URL, ...headers },
		body: body ? JSON.stringify(body) : undefined,
	});
	const json: any = await res.json();

	return { status: res.status, data: json.data, meta: json.meta, text: JSON.stringify(json) };
}

/** A request whose answer is a file or other text rather than JSON, as the given user (admin when none) */
export async function callText(path: string, user?: TUser) {
	const { id, role } = user ?? (await admin());
	const token = await sign({ auid: id, aurl: role, exp: Math.floor(Date.now() / 1000) + 600 }, env.APP_KEY, 'HS256');
	const res = await app.request(`http://localhost/api/v1${path}`, { headers: { 'x-device': 'external', authorization: `Bearer ${token}`, origin: env.NEXT_PUBLIC_APP_URL } });

	// `res.text()` drops a byte order mark, which a file for a spreadsheet needs to keep
	return { status: res.status, headers: res.headers, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(await res.arrayBuffer()) };
}

/** A multipart request, such as an upload, as the given user (admin when none) */
export async function callForm(path: string, form: FormData, user?: TUser) {
	const { id, role } = user ?? (await admin());
	const token = await sign({ auid: id, aurl: role, exp: Math.floor(Date.now() / 1000) + 600 }, env.APP_KEY, 'HS256');
	const res = await app.request(`http://localhost/api/v1${path}`, {
		method: 'POST',
		headers: { 'x-device': 'external', authorization: `Bearer ${token}`, origin: env.NEXT_PUBLIC_APP_URL },
		body: form,
	});
	const json: any = await res.json();

	return { status: res.status, data: json.data, message: json.message as string, text: JSON.stringify(json) };
}

/** Request as admin that must succeed; returns the response data */
export async function ok(method: string, path: string, body?: unknown): Promise<any> {
	const res = await call(method, path, body);
	assert.ok(res.status < 300, `${method} ${path} -> ${res.status} ${res.text}`);

	return res.data;
}

/** Request as admin that must be rejected with this status and message */
export async function fails(method: string, path: string, body: unknown, status: number, message: RegExp) {
	const res = await call(method, path, body);
	assert.equal(res.status, status, `${method} ${path} -> ${res.status} ${res.text}`);
	assert.match(res.text, message);
}

/** A non-admin user holding exactly these permissions */
export async function createUser(name: string, permissions: string[]): Promise<TUser> {
	const [role] = await db.insert(RolesTable).values({ name }).returning();
	const [user] = await db.insert(UsersTable).values({ name, email: `${name}@example.test` }).returning();
	await db.insert(RoleUserTable).values({ user_id: user.id, role_id: role.id });

	const all = await db.select().from(PermissionsTable);
	const granted = all.filter((permission) => permissions.includes(permission.name));
	assert.equal(granted.length, permissions.length, 'Unknown permission');
	await db.insert(RolePermissionTable).values(granted.map((permission) => ({ role_id: role.id, permission_id: permission.id })));

	return { id: user.id, role: name };
}

/** Today in the default business timezone, and days relative to it */
export const today = () => todayIn(TZ_WIB);
export const daysFromToday = (days: number) => dayjs.utc(today()).add(days, 'day').format('YYYY-MM-DD');
