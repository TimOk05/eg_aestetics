import { prepareRefraction } from './refraction.js';

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#site-nav');
const mobile = matchMedia('(max-width: 760px)');

function setMenu(open, focusButton = false) {
  menuButton.setAttribute('aria-expanded', String(open));
  navigation.hidden = mobile.matches && !open;
  if (focusButton) menuButton.focus();
}

function syncMenu() {
  menuButton.hidden = !mobile.matches;
  setMenu(false);
}

syncMenu();
mobile.addEventListener('change', syncMenu);
menuButton.addEventListener('click', () => setMenu(navigation.hidden));

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
    setMenu(false, true);
  }
});

navigation.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!mobile.matches || !link) return;
  setMenu(false);
  document.getElementById(link.hash.slice(1))?.focus({ preventScroll: true });
});

document.addEventListener('pointerdown', event => {
  if (menuButton.getAttribute('aria-expanded') !== 'true') return;
  if (!navigation.contains(event.target) && !menuButton.contains(event.target)) setMenu(false);
});

prepareRefraction(document.querySelector('.hero-photo'));
