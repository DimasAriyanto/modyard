'use client';

import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FileUpload } from '@/components/ui/file-upload';
import { useUploadImage } from '@/features/upload/hooks/use-upload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCreateProduct, useUnitOptions, useUpdateProduct } from '@/modules/product/ui/hooks/use-product';
import { useProductCategories } from '@/modules/product/ui/hooks/use-product-category';
import { getAppCurrency } from '@/libs/dayjs';
import { CompanyScopeSwitch } from '@/modules/company/ui/public';
import { getErrorMessage, toastMutationError } from '@/libs/toast';
import { createProductSchema, PRODUCT_TYPES, type TProduct, type TProductType } from '@/modules/product/contracts';

interface ProductFormModalProps {
	isOpen: boolean;
	onClose: () => void;
	/** `null` opens the form in create mode */
	product: TProduct | null;
	/** A list of one type only creates that type, so the form does not ask */
	fixedType?: TProductType;
}

// Radix Select does not allow an empty string as an item value
const UNCATEGORIZED = 'uncategorized';
const NO_UNIT = 'none';
// A unit typed before units had their own table and not matching any of them
const CUSTOM_UNIT = 'custom';

const toFormValues = (product: TProduct | null, fixedType?: TProductType) => ({
	type: (product?.type ?? fixedType ?? 'product') as TProductType,
	sku: product?.sku ?? '',
	name: product?.name ?? '',
	description: product?.description ?? '',
	image_url: product?.image_url ?? '',
	price: (product?.price ?? null) as number | null,
	unit_id: product?.unit_id ?? (product?.unit ? CUSTOM_UNIT : NO_UNIT),
	category_id: product?.category_id ?? UNCATEGORIZED,
	is_active: product?.is_active ?? true,
	show_on_website: product?.show_on_website ?? false,
	company_id: product?.company_id ?? null,
});

export function ProductFormModal({ isOpen, onClose, product, fixedType }: ProductFormModalProps) {
	const [values, setValues] = useState(() => toFormValues(product, fixedType));
	const [error, setError] = useState('');
	const [files, setFiles] = useState<File[]>([]);
	const upload = useUploadImage();

	const { data: categoriesRes } = useProductCategories();
	const categories = categoriesRes?.data ?? [];
	const { data: unitsRes } = useUnitOptions();
	const units = unitsRes?.data ?? [];

	const createMutation = useCreateProduct({ onSuccess: onClose });
	const updateMutation = useUpdateProduct({ onSuccess: onClose });
	const isLoading = createMutation.isPending || updateMutation.isPending || upload.isPending;

	// Reset the form each time the dialog opens
	const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
	if (isOpen !== prevIsOpen) {
		setPrevIsOpen(isOpen);
		if (isOpen) {
			setValues(toFormValues(product, fixedType));
			setError('');
			setFiles([]);
		}
	}

	const noun = fixedType === 'service' ? 'Service' : 'Product';

	const setField = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => {
		setValues((prev) => ({ ...prev, [key]: value }));
		setError('');
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (values.price === null) {
			setError('Price is required');
			return;
		}

		const parsed = createProductSchema.safeParse({
			...values,
			category_id: values.category_id === UNCATEGORIZED ? null : values.category_id,
			// A kept custom unit stays as typed text
			unit: values.unit_id === CUSTOM_UNIT ? product?.unit : null,
			unit_id: values.unit_id === NO_UNIT || values.unit_id === CUSTOM_UNIT ? null : values.unit_id,
		});
		if (!parsed.success) {
			setError(parsed.error.issues[0].message);
			return;
		}

		try {
			// Uploaded only once the rest is valid, so a refused form leaves no stray file
			const data = files[0] ? { ...parsed.data, image_url: (await upload.mutateAsync({ file: files[0], folder: 'products' })).data!.url } : parsed.data;

			if (product) {
				await updateMutation.mutateAsync({ id: product.id, data });
				toast.success(`${noun} updated`);
			} else {
				await createMutation.mutateAsync(data);
				toast.success(`${noun} created`);
			}
		} catch (err) {
			setError(getErrorMessage(err));
			toastMutationError(err);
		}
	};

	return (
		<Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
				<DialogHeader>
					<DialogTitle>{product ? `Edit ${noun}` : `Create ${noun}`}</DialogTitle>
					<DialogDescription>{product ? 'Update this product or service.' : 'Add a new product or service.'}</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} noValidate>
					<div className="grid gap-4 py-4">
						<div className="grid gap-2">
							<Label htmlFor="name">Name</Label>
							<Input id="name" value={values.name} onChange={(e) => setField('name', e.target.value)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label>Photo</Label>
							{values.image_url && files.length === 0 ? (
								<div className="flex items-start gap-2">
									{/* eslint-disable-next-line @next/next/no-img-element -- uploads can live on any storage host */}
									<img src={values.image_url} alt={values.name} className="size-24 rounded-md border object-cover" />
									<Button type="button" variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => setField('image_url', '')} disabled={isLoading} aria-label="Remove photo">
										<X className="size-4" />
									</Button>
								</div>
							) : (
								<FileUpload compact accept="image/png,image/jpeg,image/webp" maxSize={5 * 1024 * 1024} value={files} onChange={setFiles} disabled={isLoading} />
							)}
							<p className="text-xs text-muted-foreground">Shown on the website where this item is listed.</p>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							{!fixedType && (
								<div className="grid gap-2">
									<Label htmlFor="type">Type</Label>
									<Select value={values.type} onValueChange={(type) => setField('type', type as TProductType)} disabled={isLoading}>
										<SelectTrigger id="type">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{PRODUCT_TYPES.map((type) => (
												<SelectItem key={type} value={type} className="capitalize">{type}</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							)}
							<div className="grid gap-2">
								<Label htmlFor="category">Category</Label>
								<Select value={values.category_id} onValueChange={(id) => setField('category_id', id)} disabled={isLoading}>
									<SelectTrigger id="category">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value={UNCATEGORIZED}>Uncategorized</SelectItem>
										{categories.map((category) => (
											<SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							<div className="grid gap-2">
								<Label htmlFor="price">Price ({getAppCurrency()})</Label>
								<NumberInput id="price" allowEmpty decimal hideControls min={0} value={values.price} onChange={(price) => setField('price', price)} disabled={isLoading} />
							</div>
							<div className="grid gap-2">
								<Label htmlFor="unit">Unit</Label>
								<Select value={values.unit_id} onValueChange={(id) => setField('unit_id', id)} disabled={isLoading}>
									<SelectTrigger id="unit">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value={NO_UNIT}>No unit</SelectItem>
										{product?.unit && !product.unit_id && <SelectItem value={CUSTOM_UNIT}>{product.unit} (custom)</SelectItem>}
										{units.map((unit) => (
											<SelectItem key={unit.id} value={unit.id}>{unit.name}</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						</div>
						<div className="grid gap-2">
							<Label htmlFor="sku">SKU</Label>
							<Input id="sku" value={values.sku} onChange={(e) => setField('sku', e.target.value)} disabled={isLoading} />
						</div>
						<div className="grid gap-2">
							<Label htmlFor="description">Description</Label>
							<Textarea id="description" rows={3} value={values.description} onChange={(e) => setField('description', e.target.value)} disabled={isLoading} />
						</div>
						<div className="flex items-center justify-between">
							<Label htmlFor="is_active">Active</Label>
							<Switch id="is_active" checked={values.is_active} onCheckedChange={(checked) => setField('is_active', checked)} disabled={isLoading} />
						</div>
						<div className="flex items-start justify-between gap-4">
							<div className="grid gap-1">
								<Label htmlFor="show_on_website">Show on website</Label>
								<p className="text-xs text-muted-foreground">Lets website pages list this item and gives it its own page. Name, description, price and photo become public.</p>
							</div>
							<Switch id="show_on_website" checked={values.show_on_website} onCheckedChange={(checked) => setField('show_on_website', checked)} disabled={isLoading} />
						</div>
						<CompanyScopeSwitch value={values.company_id} onChange={(id) => setField('company_id', id)} disabled={isLoading} />
						{error && <p className="text-sm text-destructive">{error}</p>}
					</div>
					<DialogFooter>
						<Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
							Cancel
						</Button>
						<Button type="submit" disabled={isLoading}>
							{isLoading && <Loader2 className="size-4 mr-1.5 animate-spin" />}
							{product ? 'Update' : 'Create'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
