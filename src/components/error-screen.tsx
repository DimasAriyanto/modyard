import { SquareDashedBottomCode } from 'lucide-react';
import { TErrorComp } from '@/providers/error-provider';
import { Button } from '@/components/ui/button';

export const ErrorScreen = (props: TErrorComp) => {
	return (
		<div className="w-full h-screen inset-0 flex-1 flex items-center justify-center">
			<div className="w-full max-w-3xl flex flex-col gap-2">
				<div className="flex flex-col mb-2">
					<SquareDashedBottomCode className="w-[50px] h-[50px] text-warning" />
					<h2 className="text-[28px] mt-[10px]">Oops, there is an error!</h2>
					<code className="text-[12px]">Uncaught error: {props.message}</code>
				</div>
				<div>
					<Button type="button" variant="outline" onClick={() => props.setState!()}>
						<span>Try again?</span>
					</Button>
				</div>
			</div>
		</div>
	);
};
