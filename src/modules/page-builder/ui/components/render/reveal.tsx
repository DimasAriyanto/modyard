'use client';

import { useEffect, useRef } from 'react';

/**
 * Plays the entrance animation of the columns and sections that have one, once they scroll into view.
 * Nothing is hidden until this has run in the browser, so without script, or for anyone who asks for
 * less motion, the page simply shows. What is already on screen is shown without a flash.
 */
export function RevealOnScroll() {
	const marker = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const root = marker.current?.parentElement;
		if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		const targets = [...root.querySelectorAll<HTMLElement>('[data-animate]')];
		const visible = (element: HTMLElement) => element.getBoundingClientRect().top < window.innerHeight;
		targets.filter(visible).forEach((element) => element.setAttribute('data-revealed', ''));

		const observer = new IntersectionObserver((entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				entry.target.setAttribute('data-revealed', '');
				observer.unobserve(entry.target);
			}
		}, { threshold: 0.1 });
		targets.filter((element) => !element.hasAttribute('data-revealed')).forEach((element) => observer.observe(element));
		root.setAttribute('data-reveal-armed', '');

		return () => {
			observer.disconnect();
			root.removeAttribute('data-reveal-armed');
		};
	}, []);

	return <span ref={marker} hidden />;
}
