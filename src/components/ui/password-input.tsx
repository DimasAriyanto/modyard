'use client';

import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/libs/utils';

/** A password field with a button that shows what was typed. Takes what `Input` takes, except `type` */
function PasswordInput({ className, ...props }: Omit<React.ComponentProps<typeof Input>, 'type'>) {
	const [isVisible, setIsVisible] = React.useState(false);

	return (
		<div className="relative">
			<Input {...props} type={isVisible ? 'text' : 'password'} className={cn('pr-10', className)} />
			<Button
				type="button"
				variant={null}
				size={null}
				tabIndex={-1}
				aria-label={isVisible ? 'Hide password' : 'Show password'}
				aria-pressed={isVisible}
				onClick={() => setIsVisible((previous) => !previous)}
				className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-3"
			>
				{isVisible ? <EyeOff size={16} /> : <Eye size={16} />}
			</Button>
		</div>
	);
}

export { PasswordInput };
