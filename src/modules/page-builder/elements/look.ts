/** Classes that more than one element uses. Spelled out because Tailwind only sees class names that appear literally in the source */

export const JUSTIFY = { left: 'justify-start', center: 'justify-center', right: 'justify-end' };

export const ICON_GLYPH = { sm: 'size-5', md: 'size-8', lg: 'size-12', xl: 'size-16' };
export const ICON_BOX = { sm: 'size-10', md: 'size-16', lg: 'size-24', xl: 'size-32' };
export const ICON_SHAPE_CLASSES = { circle: 'rounded-full', rounded: 'rounded-2xl' };
export const ICON_FILL_CLASSES = { soft: 'bg-current/10', solid: 'bg-primary text-primary-foreground', outline: 'border-2 border-current' };

// The outline of each shape: rounded corners, or a clip-path drawn on the picture's own width and height.
// A clip-path cuts a border and a shadow off, so they are not offered on the picture
export const IMAGE_SHAPE_FORMS = {
	rounded: 'rounded-lg',
	square: '',
	'leaf-left': 'rounded-md rounded-tl-[30%] rounded-br-[30%]',
	'leaf-right': 'rounded-md rounded-tr-[30%] rounded-bl-[30%]',
	arch: 'rounded-b-md rounded-t-full',
	pill: 'rounded-full',
	circle: 'rounded-full',
	hexagon: '[clip-path:polygon(25%_3%,75%_3%,100%_50%,75%_97%,25%_97%,0_50%)]',
	diamond: '[clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]',
	triangle: '[clip-path:polygon(50%_0,100%_100%,0_100%)]',
	pentagon: '[clip-path:polygon(50%_0,100%_38%,82%_100%,18%_100%,0_38%)]',
	star: '[clip-path:polygon(50%_0,61%_35%,98%_35%,68%_57%,79%_91%,50%_70%,21%_91%,32%_57%,2%_35%,39%_35%)]',
};

// Each shape also fixes the picture's proportions, so a shape never looks squashed
export const IMAGE_SHAPE_CLASSES = {
	rounded: `h-auto ${IMAGE_SHAPE_FORMS.rounded}`,
	square: 'h-auto',
	'leaf-left': `aspect-square object-cover ${IMAGE_SHAPE_FORMS['leaf-left']}`,
	'leaf-right': `aspect-square object-cover ${IMAGE_SHAPE_FORMS['leaf-right']}`,
	arch: `aspect-4/5 object-cover ${IMAGE_SHAPE_FORMS.arch}`,
	pill: `aspect-3/2 object-cover ${IMAGE_SHAPE_FORMS.pill}`,
	circle: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.circle}`,
	hexagon: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.hexagon}`,
	diamond: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.diamond}`,
	triangle: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.triangle}`,
	pentagon: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.pentagon}`,
	star: `aspect-square object-cover ${IMAGE_SHAPE_FORMS.star}`,
};

/** The look of running text inside a Text or a Rich text */
export const RICH_TEXT =
	'[&_a]:underline [&_:is(h1,h2,h3,h4)]:scroll-mt-20 [&_:is(h1,h2,h3,h4)]:tracking-tight [&_h1]:mt-4 [&_h1]:mb-3 [&_h1]:text-3xl [&_h1]:font-bold @2xl:[&_h1]:text-5xl [&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-bold @2xl:[&_h2]:text-3xl [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-xl [&_h3]:font-semibold [&_h4]:mt-3 [&_h4]:mb-2 [&_h4]:text-lg [&_h4]:font-semibold [&_:first-child]:mt-0 [&_img]:my-4 [&_img]:rounded-md [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_p]:leading-relaxed [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-5';

/** The look of each heading level */
export const HEADINGS = {
	1: 'text-3xl font-bold tracking-tight @2xl:text-5xl',
	2: 'text-2xl font-bold tracking-tight @2xl:text-3xl',
	3: 'text-xl font-semibold',
	4: 'text-lg font-semibold',
};
