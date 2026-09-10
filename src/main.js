import './style.css';

const viewer = document.querySelector('.viewer');
const host = document.querySelector('#canvas-host');
const loading = document.querySelector('#load-state');
const fallback = document.querySelector('#fallback');
const message = document.querySelector('#fallback-message');
const zoomValue = document.querySelector('#zoom-value');
const zoomIn = document.querySelector('#zoom-in');
const zoomOut = document.querySelector('#zoom-out');
const reset = document.querySelector('#reset-view');
const retry = document.querySelector('#retry');
let scene;
let pending = false;

function unavailable(text) {
  scene?.dispose();
  scene = undefined;
  host.replaceChildren();
  loading.hidden = true;
  fallback.hidden = false;
  message.textContent = text;
  viewer.setAttribute('aria-busy', 'false');
  for (const button of [zoomIn, zoomOut, reset]) button.disabled = true;
  document.querySelector('.gesture-hint').hidden = true;
  document.querySelector('.zoom-hint').hidden = true;
}

async function start() {
  if (pending) return;
  pending = true;
  retry.disabled = true;
  fallback.hidden = true;
  loading.hidden = false;
  viewer.setAttribute('aria-busy', 'true');
  try {
    await document.fonts.ready;
    const { createScene } = await import('./scene.js');
    scene = createScene(host, {
      onChange({ zoom, atMin, atMax }) {
        zoomValue.innerHTML = `${zoom}<span>%</span>`;
        zoomIn.disabled = atMin;
        zoomOut.disabled = atMax;
      },
      onContextLost() {
        unavailable('Связь с графическим устройством прервалась. Попробуйте загрузить модель снова.');
      },
    });
    reset.disabled = false;
    loading.hidden = true;
    document.querySelector('.gesture-hint').hidden = false;
    document.querySelector('.zoom-hint').hidden = false;
    viewer.setAttribute('aria-busy', 'false');
  } catch (error) {
    unavailable('Не удалось открыть 3D-модель. Проверьте поддержку WebGL и попробуйте снова.');
    console.error('Ошибка загрузки 3D-модели:', error);
  } finally {
    pending = false;
    retry.disabled = false;
  }
}

zoomIn.addEventListener('click', () => scene?.zoomIn());
zoomOut.addEventListener('click', () => scene?.zoomOut());
reset.addEventListener('click', () => scene?.reset());
retry.addEventListener('click', start);
window.addEventListener('pagehide', () => {
  scene?.dispose();
  scene = undefined;
});
window.addEventListener('pageshow', evt => {
  if (evt.persisted) start();
});

start();
