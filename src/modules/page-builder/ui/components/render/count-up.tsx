'use client';

import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 1400;

/** A number that counts up from 0 the first time it is on the screen. It shows the final number to start with, so a page without script and a visitor who asks for less motion see it at once */
export function CountUp({ value, className }: { value: number; className?: string }) {
	const [shown, setShown] = useState(value);
	const box = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const element = box.current;
		if (!element || typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		// Not on the screen yet: wait to count until it is. A number that is already in view starts from 0 now
		let frame = 0;
		const observer = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			observer.disconnect();
			const start = performance.now();
			const step = (now: number) => {
				const done = Math.min((now - start) / DURATION_MS, 1);
				// Slows down toward the end
				setShown(Math.round(value * (1 - (1 - done) ** 3)));
				if (done < 1) frame = requestAnimationFrame(step);
			};
			setShown(0);
			frame = requestAnimationFrame(step);
		});
		observer.observe(element);

		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [value]);

	return (
		<span ref={box} className={className}>
			{shown.toLocaleString('en-US')}
		</span>
	);
}
