import { useQuery } from '@tanstack/react-query';
import * as formApi from '@/modules/page-builder/ui/apis/form.api';

export const useForms = () => useQuery({ queryKey: ['forms', 'list'], queryFn: () => formApi.getForms() });

export const useSubmissions = (query: Parameters<typeof formApi.getSubmissions>[0]) =>
	useQuery({ queryKey: ['forms', 'submissions', query], queryFn: () => formApi.getSubmissions(query), refetchOnMount: 'always' });
