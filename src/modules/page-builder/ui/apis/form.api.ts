import { client, handleResponse } from '@/libs/api';
import type { TForm, TFormListItem, TFormRequest, TLeadRequest, TSubmission, TSubmissionRequest } from '@/modules/page-builder/form-contracts';

const forms = () => client.api.v1.forms;

// The client types path parameters only, so bodies and queries are cast
type TWithJson<T> = { param: { id: string }; json: T };

export const getForms = () => handleResponse<TFormListItem[]>(forms().$get());
export const createForm = (json: TFormRequest) => handleResponse<TForm>(forms().$post({ json } as { json: TFormRequest }));
export const updateForm = (id: string, json: TFormRequest) => handleResponse<TForm>(forms()[':id'].$put({ param: { id }, json } as TWithJson<TFormRequest>));
export const deleteForm = (id: string) => handleResponse<null>(forms()[':id'].$delete({ param: { id } }));

/** Called from the public site */
export const submitForm = (id: string, json: TSubmissionRequest) =>
	handleResponse<null>(forms().public[':id'].$post({ param: { id }, json } as TWithJson<TSubmissionRequest>));

export const getSubmissions = (query: { page: number; limit: number; form_id?: string; status?: string; from?: string; to?: string; search?: string }) =>
	handleResponse<TSubmission[]>(forms().submissions.$get({ query: query as unknown as Record<string, string> }));
export const setSubmissionRead = (id: string, read: boolean) =>
	handleResponse<null>(forms().submissions[':id'].$put({ param: { id }, json: { read } } as TWithJson<{ read: boolean }>));
export const deleteSubmission = (id: string) => handleResponse<null>(forms().submissions[':id'].$delete({ param: { id } }));

/** The submissions of a form as a CSV file, narrowed like the list; the file name is the one the server chose */
export async function exportSubmissions(id: string, query: { status?: string; from?: string; to?: string; search?: string }) {
	const response = await forms()[':id'].export.$get({ param: { id }, query } as { param: { id: string } });
	if (!response.ok) {
		const failure = (await response.json().catch(() => null)) as { message?: string } | null;
		throw new Error(failure?.message ?? 'The export failed');
	}

	return { blob: await response.blob(), filename: /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'submissions.csv' };
}

export const getLeadTarget = () => handleResponse<{ available: boolean }>(forms()['lead-target'].$get());
export const saveSubmissionAsContact = (id: string, json: TLeadRequest) =>
	handleResponse<{ contact_id: string; existing: boolean }>(forms().submissions[':id'].contact.$post({ param: { id }, json } as TWithJson<TLeadRequest>));
