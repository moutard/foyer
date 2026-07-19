const revealEls = document.querySelectorAll('[data-reveal]');
const header = document.querySelector('.site-header');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.1 },
  );

  for (const el of revealEls) {
    observer.observe(el);
  }
} else {
  for (const el of revealEls) {
    el.classList.add('is-visible');
  }
}

function syncHeader() {
  if (!header) return;
  header.classList.toggle('is-scrolled', window.scrollY > 8);
}

syncHeader();
window.addEventListener('scroll', syncHeader, { passive: true });
