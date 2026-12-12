import { mountShowcase } from './showcase.js?v=story';
import { mountStory } from './story.js';

const stage = document.querySelector('[data-showcase]');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

if (stage && 'IntersectionObserver' in window) {
  const sections = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      if (!reducedMotion.matches) target.classList.add('revealed');
      sections.unobserve(target);
    }
  }, { threshold: .22 });
  document.querySelectorAll('[data-reveal]').forEach(section => sections.observe(section));

  const stageLoader = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    stageLoader.disconnect();
    void mountShowcase(stage, reducedMotion).catch(() => {
      // The room image and video are available independently of WebGL.
    });
  }, { rootMargin: '120px' });
  stageLoader.observe(stage);
}

const story = document.querySelector('[data-story]');
if (story && 'IntersectionObserver' in window && 'ResizeObserver' in window && CSS.supports('position', 'sticky')) {
  mountStory(story, reducedMotion);
}
