import { useQuery } from '@tanstack/react-query';
import * as redirectApi from '@/modules/page-builder/ui/apis/redirect.api';

export const useRedirects = (search?: string) => useQuery({ queryKey: ['redirects', 'list', search ?? ''], queryFn: () => redirectApi.getRedirects(search || undefined) });
