import { ClipboardList } from 'lucide-react';
import { FormView } from '@/modules/page-builder/ui/components/render/form-view';
import { ChoiceField } from '@/modules/page-builder/ui/components/editor/choice-field';
import { useForms } from '@/modules/page-builder/ui/hooks/use-form';
import { defineUi } from '../ui-types';
import { patchOf } from '../patch';

/** Forms are made on the Forms screen; a page only names one */
function FormPicker({ value, onChange }: { value: string; onChange: (formId: string) => void }) {
	const { data, isLoading, isError } = useForms();
	const forms = data?.data ?? [];

	if (isLoading) return <p className="text-sm text-muted-foreground">Loading forms…</p>;
	if (isError) return <p className="text-sm text-destructive">You cannot see the forms, or they failed to load.</p>;
	if (forms.length === 0) return <p className="text-sm text-muted-foreground">No forms yet. Make one under Website, Forms.</p>;

	return (
		<ChoiceField
			label="Form"
			value={value}
			options={forms.map((form) => [form.id, `${form.name} (${form.locale.toUpperCase()})${form.is_active ? '' : ', switched off'}`])}
			onChange={onChange}
		/>
	);
}

export const formUi = defineUi('form', {
	icon: ClipboardList,
	body: ({ data, editing }) => (data && 'form' in data ? <FormView form={data.form} preview={editing} /> : null),
	Fields: ({ element, onChange }) => <FormPicker value={element.content.form_id} onChange={(form_id) => patchOf(onChange)(element, { form_id })} />,
});
