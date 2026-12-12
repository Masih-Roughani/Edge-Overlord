import { mountShowcase } from './showcase.js?v=story';

export function mountStory(track, preference) {
  const pin = track.querySelector('[data-story-pin]');
  const stage = track.querySelector('[data-scroll-stage]');
  const nav = track.querySelector('[data-story-nav]');
  const progress = track.querySelector('[data-story-progress]');
  const buttons = [...nav.querySelectorAll('button')];
  const chapters = [...track.querySelectorAll('[data-story-chapter]')];
  const segments = [...progress.children];
  let renderer;
  let active = -1;
  let frame = 0;

  function timeline() {
    const top = Number.parseFloat(getComputedStyle(pin).top) || 0;
    return {
      start: track.getBoundingClientRect().top + window.scrollY - top,
      distance: Math.max(1, track.offsetHeight - pin.offsetHeight),
    };
  }

  function draw() {
    frame = 0;
    const { start, distance } = timeline();
    const ratio = Math.min(1, Math.max(0, (window.scrollY - start) / distance));
    const cursor = ratio * chapters.length;
    const index = Math.min(chapters.length - 1, Math.floor(cursor));
    const id = chapters[index].dataset.storyChapter;
    if (active !== index) {
      active = index;
      pin.dataset.storyView = id;
      chapters.forEach((chapter, i) => chapter.setAttribute('aria-hidden', String(i !== index)));
      buttons.forEach((button, i) => {
        if (i === index) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
    }
    segments.forEach((segment, i) => segment.style.setProperty('--fill', `${Math.min(1, Math.max(0, cursor - i)) * 100}%`));
    renderer?.setScrollFrame(id, cursor - index);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      const { start, distance } = timeline();
      window.scrollTo({
        top: start + distance * (index + .35) / chapters.length,
        behavior: preference.matches ? 'auto' : 'smooth',
      });
    });
  });

  track.dataset.storyReady = '';
  nav.hidden = progress.hidden = false;
  draw();
  window.addEventListener('scroll', schedule, { passive: true });
  new ResizeObserver(() => {
    track.style.setProperty('--story-pin-height', `${pin.offsetHeight}px`);
    schedule();
  }).observe(pin);

  const loader = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    loader.disconnect();
    void mountShowcase(stage, preference, { scrollDriven: true }).then(result => {
      renderer = result;
      schedule();
    }).catch(() => {
      // Each chapter includes a rendered still if the interactive scene cannot load.
    });
  }, { rootMargin: '220px' });
  loader.observe(stage);
}
