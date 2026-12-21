'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkspace } from '@/contexts/admin-layout-context';
import { useIsMobile } from '@/hooks/use-mobile';
import { toastMutationError } from '@/libs/toast';
import { pageDocumentSchema, type TPage, type TEntryType, type TPageDocument, type TPageElement } from '@/modules/page-builder/contracts';
import { changeBlockItems, changeItems, dropNode, findNode, removeNode, setBlockText, setContentText, updateBlock, updateElement, type TDragSource } from '@/modules/page-builder/ui/document';
import { insertTemplate } from '@/modules/page-builder/templates';
import { createHistory, record, redo, replacePresent, undo } from '@/modules/page-builder/ui/history';
import { useBlockData, usePage, usePublishPage, useSavePageDocument } from '@/modules/page-builder/ui/hooks/use-page';
import { PageFormModal } from '@/modules/page-builder/ui/components/page-form-modal';
import { PostFormModal } from '@/modules/page-builder/ui/components/posts/post-form-modal';
import { EditorCanvas, type TViewport } from './canvas';
import { ComponentPanel } from './component-panel';
import { IconDialog } from './icon-dialog';
import { Inspector } from './inspector';
import { ColumnResizer } from './column-resizer';
import { QuickBar } from './quick-bar';
import { TemplateDialog } from './template-dialog';
import { VersionSwitcher } from '../versions';
import { useEditorSettings } from './settings';
import { Structure } from './structure';
import { EditorToolbar } from './toolbar';
import { nodeLabel } from './tools';
import { useCanvasDrag } from './use-canvas-drag';

const ENTRIES = {
	page: { noun: 'Page', section: 'Pages', path: '/gundala-admin/d/page-builder' },
	post: { noun: 'Post', section: 'Posts', path: '/gundala-admin/d/posts' },
};

function EditorSurface({ type, initial, onReload }: { type: TEntryType; initial: TPage; onReload: () => void }) {
	const entry = ENTRIES[type];
	const router = useRouter();
	const [page, setPage] = useState(initial);
	const [history, setHistory] = useState(() => createHistory(initial.document));
	// Bumped by undo and redo, so inputs that read their value only once start over
	const [generation, setGeneration] = useState(0);
	const document = history.present;
	const blockData = useBlockData(document, initial.locale);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	// A version of the page shown on the canvas for now, such as a shape that is pointed at. It is never saved
	const [preview, setPreview] = useState<TPageDocument | null>(null);
	const [itemFocus, setItemFocus] = useState<{ id: string; index: number; seq: number } | null>(null);
	// A request for the cursor is for the element that is selected now; it must not wait for a later selection
	const [focusSelection, setFocusSelection] = useState(selectedId);
	if (focusSelection !== selectedId) {
		setFocusSelection(selectedId);
		setItemFocus(null);
		setPreview(null);
	}
	const [viewport, setViewport] = useState<TViewport>('desktop');
	const [showSettings, setShowSettings] = useState(false);
	const [settings, setSettings] = useEditorSettings();
	const [tab, setTab] = useState('components');
	const [panelOpen, setPanelOpen] = useState(false);
	const [pendingRemove, setPendingRemove] = useState<string | null>(null);
	// The icon element whose picture is being chosen in the dialog
	const [iconTarget, setIconTarget] = useState<string | null>(null);
	const [templatesOpen, setTemplatesOpen] = useState(false);
	// Where to go once the changes are saved or given up
	const [leavingTo, setLeavingTo] = useState<string | null>(null);
	// Bumped by "Reload canvas", which restarts carousels and the like
	const [canvasRun, setCanvasRun] = useState(0);
	const isMobile = useIsMobile();

	const saveMutation = useSavePageDocument(type);
	const publishMutation = usePublishPage(type);
	const busy = saveMutation.isPending || publishMutation.isPending;
	// Compared by value, so undoing a change by hand clears the flag
	const dirty = JSON.stringify(document) !== JSON.stringify(page.document);

	const change = useCallback((next: TPageDocument, mergeKey?: string) => {
		setHistory((current) => record(current, next, mergeKey ?? null, Date.now()));
	}, []);

	const step = useCallback((direction: typeof undo) => {
		setHistory(direction);
		setGeneration((value) => value + 1);
	}, []);

	const drag = useCanvasDrag(document, (next, id) => {
		change(next);
		setSelectedId(id);
	});

	/** Returns whether the draft is now stored */
	const save = useCallback(async () => {
		const parsed = pageDocumentSchema.safeParse(document);
		if (!parsed.success) {
			const issue = parsed.error.issues[0];
			// Point at the broken element
			const [, sectionIndex, , columnIndex, , elementIndex] = issue.path;
			const section = document.sections[sectionIndex as number];
			setSelectedId(section?.columns[columnIndex as number]?.elements[elementIndex as number]?.id ?? section?.id ?? null);
			toast.error(issue.message);
			return false;
		}

		try {
			const { data } = await saveMutation.mutateAsync({ id: page.id, data: { revision: page.revision, document } });
			setPage(data);
			// Keep anything typed while the request was running
			setHistory((current) => (current.present === document ? replacePresent(current, data.document) : current));
			return true;
		} catch (error) {
			toastMutationError(error);
			return false;
		}
	}, [document, page.id, page.revision, saveMutation]);

	const handleSave = useCallback(async () => {
		if (await save()) toast.success('Draft saved');
	}, [save]);

	const handlePublish = async () => {
		if (dirty && !(await save())) return;
		try {
			const { data } = await publishMutation.mutateAsync(page.id);
			setPage(data);
			toast.success(`${entry.noun} published`);
		} catch (error) {
			toastMutationError(error);
		}
	};

	useEffect(() => {
		const warn = (event: BeforeUnloadEvent) => {
			if (dirty) event.preventDefault();
		};
		const shortcut = (event: KeyboardEvent) => {
			if (!event.ctrlKey && !event.metaKey) return;
			const key = event.key.toLowerCase();

			if (key === 's') {
				event.preventDefault();
				if (dirty && !busy) void handleSave();
				return;
			}

			// Inside a text field these keys undo the typing there
			const target = event.target as HTMLElement;
			if (target.isContentEditable || target.matches('input, textarea')) return;

			if (key === 'z' || key === 'y') {
				event.preventDefault();
				step(key === 'y' || event.shiftKey ? redo : undo);
			}
		};

		window.addEventListener('beforeunload', warn);
		window.addEventListener('keydown', shortcut);
		return () => {
			window.removeEventListener('beforeunload', warn);
			window.removeEventListener('keydown', shortcut);
		};
	}, [dirty, busy, handleSave, step]);

	const open = (path: string) => (dirty ? setLeavingTo(path) : router.push(path));
	const leave = () => open(entry.path);
	useWorkspace(entry.section, leave);

	const closeSettings = () => {
		setShowSettings(false);
		onReload();
	};

	/** Adds at the end of the page */
	const append = (source: TDragSource) => {
		const dropped = dropNode(document, source, { targetId: null, after: false });
		if (!dropped) return;

		change(dropped.document);
		setSelectedId(dropped.id);
	};

	/** A template goes after the selected section, else at the end */
	const addTemplate = (templateId: string) => {
		const inserted = insertTemplate(document, templateId, findNode(document, selectedId)?.section.id ?? null);
		if (!inserted) return;

		change(inserted.document);
		setSelectedId(inserted.id);
	};

	const remove = (id: string) => {
		const node = findNode(document, id);
		if (!node) return;

		change(removeNode(document, id));
		setSelectedId(node.kind === 'element' ? (node.groups.at(-1)?.id ?? node.column.id) : node.kind === 'column' ? node.section.id : null);
	};
	const requestRemove = (id: string) => (settings.confirmDelete ? setPendingRemove(id) : remove(id));
	const pendingNode = findNode(document, pendingRemove);
	const iconNode = findNode(document, iconTarget);

	const handleReset = () => {
		change(page.document);
		setGeneration((value) => value + 1);
		setSelectedId(null);
	};

	/** Opens the saved draft in a new tab */
	const handlePreview = async () => {
		// Opened before saving, or the browser blocks it as a pop-up
		const tab = window.open('about:blank', '_blank');
		if (!tab) return toast.error('Allow pop-ups to open the preview');
		tab.opener = null;

		if (dirty && !(await save())) return tab.close();
		tab.location.replace(`/preview/${page.id}${type === 'post' ? '?type=post' : ''}`);
	};

	const select = (id: string | null) => {
		setSelectedId(id);
		if (id) setTab('components');
	};

	const panel = (
		<ComponentPanel
			tab={tab}
			onTabChange={setTab}
			settings={settings}
			onSettingsChange={setSettings}
			components={
				<Inspector
					key={generation}
					document={document}
					selectedId={findNode(document, selectedId) ? selectedId : null}
					onSelect={setSelectedId}
					onChange={change}
					onRemove={requestRemove}
					paletteDrag={drag.paletteProps}
					viewport={viewport}
					onTemplates={() => setTemplatesOpen(true)}
					onPreview={setPreview}
				/>
			}
			structure={<Structure document={document} selectedId={selectedId} onSelect={setSelectedId} onEdit={select} onRemove={requestRemove} />}
		/>
	);

	return (
		<>
			{!isMobile && (
				<aside aria-label="Content editor panel" className="hidden h-full w-80 shrink-0 py-2 pr-2 md:flex">
					{panel}
				</aside>
			)}
			<div className="flex min-w-0 flex-1 flex-col gap-2 py-2 pr-2 pl-2 md:pl-0">
				<EditorToolbar
					title={page.title}
					languages={<VersionSwitcher type={type} current={page.id} versions={page.translations} onOpen={open} />}
					section={entry.section}
					noun={entry.noun}
					viewport={viewport}
					onViewport={setViewport}
					dirty={dirty}
					busy={busy}
					saving={saveMutation.isPending}
					publishing={publishMutation.isPending}
					canPublish={dirty || page.has_unpublished_changes}
					canUndo={history.past.length > 0}
					canRedo={history.future.length > 0}
					onUndo={() => step(undo)}
					onRedo={() => step(redo)}
					onReset={handleReset}
					onSave={handleSave}
					onPublish={handlePublish}
					onPreview={handlePreview}
					onReload={() => setCanvasRun((value) => value + 1)}
					onSettings={() => setShowSettings(true)}
					onBack={leave}
					onOpenPanel={() => setPanelOpen(true)}
				/>
				<EditorCanvas
					key={canvasRun}
					viewport={viewport}
					document={preview ?? document}
					data={blockData}
					editor={{
						selectedId,
						onSelect: select,
						onEdit: (id) => setIconTarget(id),
						onText: (id, path, text) => {
							const node = findNode(document, id);
							if (node?.kind === 'element') change(updateElement(document, setContentText(node.element, path, text)), `${id}:${path}`);
							// The texts of a block, such as its heading, belong to the section that holds it
							if (node?.kind === 'section' && node.section.block) change(updateBlock(document, id, setBlockText(node.section.block, path, text)), `${id}:${path}`);
						},
						itemFocus,
						onItems: (id, op, focus) => {
							const node = findNode(document, id);
							// No merge key: each added or removed item is a step of its own to undo
							if (node?.kind === 'element') change(updateElement(document, changeItems(node.element, op)));
							else if (node?.kind === 'section' && node.section.block) change(updateBlock(document, id, changeBlockItems(node.section.block, op)));
							else return;
							// The cursor goes to the new item, or to the one before the item that was removed
							if (focus) setItemFocus((current) => ({ id, index: op.kind === 'add' ? op.after + 1 : Math.max(op.index - 1, 0), seq: (current?.seq ?? 0) + 1 }));
						},
						dragProps: drag.nodeProps,
						drop: drag.indicator,
						guides: settings.showGuides,
						resizer: (id) => <ColumnResizer document={document} columnId={id} device={viewport} onChange={(next) => change(next, `${id}:resize`)} />,
						toolbar: (id) => <QuickBar document={document} id={id} onChange={change} onRemove={requestRemove} onSelect={setSelectedId} device={viewport} />,
					}}
					dragProps={drag.canvasProps}
					published={page.status === 'published'}
					isHome={page.is_home}
					note={dirty ? 'Unsaved changes' : page.status === 'published' && page.has_unpublished_changes ? 'Saved, not yet published' : null}
					onClearSelection={() => setSelectedId(null)}
					onAdd={append}
					onTemplates={() => setTemplatesOpen(true)}
				/>
			</div>

			{isMobile && (
				<Sheet open={panelOpen} onOpenChange={setPanelOpen}>
					<SheetContent side="left" className="p-2 pt-10" aria-describedby={undefined}>
						<SheetTitle className="sr-only">Content editor panel</SheetTitle>
						{panel}
					</SheetContent>
				</Sheet>
			)}

			<TemplateDialog open={templatesOpen} onPick={addTemplate} onClose={() => setTemplatesOpen(false)} />

			{iconNode?.kind === 'element' && iconNode.element.type === 'icon' && (
				<IconDialog
					open
					value={iconNode.element.content.name}
					onPick={(name) => change(updateElement(document, { ...iconNode.element, content: { ...iconNode.element.content, name } } as TPageElement))}
					onClose={() => setIconTarget(null)}
				/>
			)}

			<AlertDialog open={!!pendingNode} onOpenChange={(open) => !open && setPendingRemove(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Delete {pendingNode && nodeLabel(pendingNode).toLowerCase()}?</AlertDialogTitle>
						<AlertDialogDescription>
							{pendingNode?.kind === 'element' ? 'It is removed from the content.' : 'Everything inside it is removed as well.'}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => pendingRemove && remove(pendingRemove)}>
							Delete
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<AlertDialog open={leavingTo !== null} onOpenChange={(open) => !open && setLeavingTo(null)}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
						<AlertDialogDescription>Your latest edits are lost if you leave now.</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Stay in the editor</AlertDialogCancel>
						<AlertDialogAction className="bg-destructive hover:bg-destructive/90" onClick={() => leavingTo && router.push(leavingTo)}>
							Discard and leave
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{type === 'post' ? (
				<PostFormModal isOpen={showSettings} onClose={closeSettings} post={page} />
			) : (
				<PageFormModal isOpen={showSettings} onClose={closeSettings} page={page} />
			)}
		</>
	);
}

export function PageEditor({ type = 'page' }: { type?: TEntryType }) {
	const { id } = useParams<{ id: string }>();
	const { data, isLoading, isError, refetch, dataUpdatedAt } = usePage(type, id);
	// Bumped after the settings dialog, to restart the editor from fresh data
	const [restarts, setRestarts] = useState(0);

	if (isLoading) return <Skeleton className="m-2 h-[70vh] w-full" />;
	if (isError || !data) {
		return (
			<p className="text-sm text-muted-foreground">
				This content could not be loaded.{' '}
				<Link href={ENTRIES[type].path} className="underline">Back to {ENTRIES[type].section.toLowerCase()}</Link>
			</p>
		);
	}

	return (
		<EditorSurface
			key={`${data.data.id}-${restarts}`}
			type={type}
			initial={data.data}
			onReload={async () => {
				const previous = dataUpdatedAt;
				const result = await refetch();
				if (result.dataUpdatedAt !== previous) setRestarts((value) => value + 1);
			}}
		/>
	);
}
