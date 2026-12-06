import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function initHomeMotion() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  gsap.registerPlugin(ScrollTrigger);

  // Subtle hero typographic entrance (keeps immediate readability, never hides below-the-fold content)
  const heroItems = document.querySelectorAll('[data-hero-stagger]');
  if (heroItems.length > 0) {
    gsap.from(heroItems, {
      y: 14,
      duration: 0.72,
      stagger: 0.06,
      ease: 'power3.out',
      clearProps: 'transform',
    });
  }

  // Exhibition gallery plates smooth glide on scroll (immediateRender: false guarantees content is always visible)
  const plates = document.querySelectorAll('[data-scroll-plate]');
  plates.forEach((el) => {
    gsap.from(el, {
      y: 22,
      duration: 0.75,
      ease: 'power3.out',
      immediateRender: false,
      clearProps: 'transform',
      scrollTrigger: {
        trigger: el,
        start: 'top 90%',
        once: true,
      },
    });
  });

  // Right-edge section progress rail active highlight
  const railLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-rail-target]'));
  railLinks.forEach((link) => {
    const id = link.dataset.railTarget;
    if (!id) return;
    const section = document.getElementById(id);
    if (!section) return;
    ScrollTrigger.create({
      trigger: section,
      start: 'top 45%',
      end: 'bottom 45%',
      onToggle: (self) => {
        if (self.isActive) {
          railLinks.forEach((l) => l.setAttribute('data-active', String(l === link)));
        }
      },
    });
  });

  // Restrained magnetic hover on primary studio pills (fine pointers only)
  if (window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const rect = btn.getBoundingClientRect();
        const relX = (e.clientX - rect.left - rect.width / 2) * 0.14;
        const relY = (e.clientY - rect.top - rect.height / 2) * 0.18;
        gsap.to(btn, { x: relX, y: relY, duration: 0.35, ease: 'power2.out' });
      });
      btn.addEventListener('pointerleave', () => {
        gsap.to(btn, { x: 0, y: 0, duration: 0.45, ease: 'elastic.out(1, 0.5)' });
      });
    });
  }
}
