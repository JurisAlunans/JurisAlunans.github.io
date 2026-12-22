// Fruit Dungeon's website: the screenshots' arrows and their big view,
// and the policy's list of sections following the reader. The pages work
// without it.
(() => {
  // ---- The screenshots: arrows to scroll them, and a tap to see one big
  // (without the script, the link opens the big picture itself).
  const shots = document.querySelector('.shots');
  if (shots) {
    const items = [...shots.querySelectorAll('li')];
    const buttons = document.querySelector('.gallery-buttons');
    const previous = buttons?.querySelector('[data-shots="previous"]');
    const next = buttons?.querySelector('[data-shots="next"]');
    if (buttons) buttons.hidden = false;
    const step = () =>
      items[0].getBoundingClientRect().width + parseFloat(getComputedStyle(shots).columnGap || 0);
    const update = () => {
      const end = shots.scrollWidth - shots.clientWidth - 4;
      if (previous) previous.disabled = shots.scrollLeft <= 4;
      if (next) next.disabled = shots.scrollLeft >= end;
    };
    previous?.addEventListener('click', () => shots.scrollBy({ left: -step(), behavior: 'smooth' }));
    next?.addEventListener('click', () => shots.scrollBy({ left: step(), behavior: 'smooth' }));
    shots.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();

    const box = document.querySelector('.lightbox');
    if (box && typeof box.showModal === 'function') {
      const image = box.querySelector('img');
      const caption = box.querySelector('p');
      const links = [...shots.querySelectorAll('.shot')];
      let shown = 0;
      const show = (index) => {
        shown = (index + links.length) % links.length;
        const link = links[shown];
        image.src = link.href;
        image.alt = link.querySelector('img').alt;
        caption.innerHTML = link.querySelector('.caption').innerHTML;
      };
      links.forEach((link, index) =>
        link.addEventListener('click', (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          show(index);
          box.showModal();
        }),
      );
      box.querySelector('[data-close]').addEventListener('click', () => box.close());
      box.addEventListener('click', (event) => {
        if (event.target === box) box.close();
      });
      box.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') show(shown + 1);
        if (event.key === 'ArrowLeft') show(shown - 1);
      });
      box.addEventListener('close', () => links[shown].focus());
    }
  }

  // ---- The policy: its list of sections stays open beside it on a wide
  // screen (on a phone, it opens when asked), and marks the one being read.
  const contents = document.querySelector('.toc details');
  if (contents && matchMedia('(min-width: 1060px)').matches) contents.open = true;
  const links = [...document.querySelectorAll('.toc a')];
  if (links.length && 'IntersectionObserver' in window) {
    const byId = new Map(links.map((link) => [decodeURIComponent(link.hash.slice(1)), link]));
    const headings = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);
    const seen = new Set();
    // At the very bottom the last sections can't scroll up to the top:
    // then the last one in sight is the one being read.
    const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const mark = () => {
      const current = atBottom()
        ? headings.filter((h) => h.getBoundingClientRect().top < innerHeight).at(-1)
        : headings.find((h) => seen.has(h)) ??
          headings.filter((h) => h.getBoundingClientRect().top < 120).at(-1);
      const here = current ? byId.get(current.id) : null;
      links.forEach((link) => link.classList.toggle('here', link === here));
    };
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => (entry.isIntersecting ? seen.add(entry.target) : seen.delete(entry.target)));
        mark();
      },
      { rootMargin: '-64px 0px -55% 0px' },
    );
    addEventListener('scroll', () => atBottom() && mark(), { passive: true });
    headings.forEach((heading) => observer.observe(heading));
  }
})();
