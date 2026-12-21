import { ArrowLeft, ArrowRight, ArrowUp, Ban, Eye, ZoomIn } from 'lucide-react';
import type { TPreviewOption } from './preview-field';

/** The ways a section or a column can appear, drawn as the movement they make */
export const ANIMATION_TILES: TPreviewOption[] = [
	{ value: 'none', name: 'None', icon: Ban },
	{ value: 'fade', name: 'Fade in', icon: Eye },
	{ value: 'up', name: 'Rise up', icon: ArrowUp },
	{ value: 'left', name: 'From left', icon: ArrowRight },
	{ value: 'right', name: 'From right', icon: ArrowLeft },
	{ value: 'zoom', name: 'Zoom in', icon: ZoomIn },
];
