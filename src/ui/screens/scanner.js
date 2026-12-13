import { h, icon } from '../dom.js';
import { sheet } from '../shell.js';
import { scanImageData } from '../../lib/ean13.js';
import { toIsbn13 } from '../../lib/isbn.js';
import { tickDouble } from '../haptic.js';

/** Scanner d'ISBN : caméra en direct (BarcodeDetector si présent, sinon décodeur maison), photo, ou saisie. */
export function openScanner(onCode) {
  let stream, timer, done = false, closed = false;
  const stop = () => { closed = true; clearInterval(timer); stream && stream.getTracks().forEach((t) => t.stop()); };
  const found = (code, api) => { if (done) return; done = true; tickDouble(); stop(); api.close(); setTimeout(() => onCode(code), 250); };
  sheet({ title: 'Scanner un code-barres', onClose: stop, content: (body, api) => {
    const status = h('p', { class: 'hint', role: 'status' }, 'Place le code-barres du dos du livre dans le cadre.');
    const video = h('video', { playsinline: '', muted: '', autoplay: '', 'aria-hidden': 'true', style: { width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: '16px', background: 'var(--fill)' } });
    const frame = h('div', { style: { position: 'relative' } }, video, h('div', { 'aria-hidden': 'true', style: { position: 'absolute', left: '10%', right: '10%', top: '35%', bottom: '35%', border: '2px solid var(--signet)', borderRadius: '10px' } }));
    const photo = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; if (!f) return;
      status.textContent = 'Lecture de la photo';
      try {
        const bmp = await createImageBitmap(f);
        const k = Math.min(1, 1600 / bmp.width);
        const cv = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
        let code = null;
        for (const rows of [41]) code = scanImageData(ctx.getImageData(0, 0, cv.width, cv.height), rows);
        if (code) found(code, api); else status.textContent = 'Aucun code lu sur cette photo. Cadre plus près, ou saisis l\'ISBN ci-dessous.';
      } catch { status.textContent = 'Cette photo n\'a pas pu être lue.'; }
    } });
    const manual = h('input', { class: 'input mono', inputmode: 'numeric', placeholder: 'ISBN (13 ou 10 chiffres)', 'aria-label': 'ISBN saisi à la main' });
    const manualErr = h('p', { class: 'err', role: 'alert' });
    body.append(frame, status, photo,
      h('button', { class: 'btn sec block', onclick: () => photo.click() }, icon('camera'), 'Prendre une photo du code'),
      h('div', { class: 'stack' }, manual, manualErr, h('button', { class: 'btn block', onclick: () => { const c = toIsbn13(manual.value); if (c) found(c, api); else manualErr.textContent = 'Cet ISBN n\'est pas valide. Vérifie les chiffres.'; } }, 'Utiliser cet ISBN')));
    startCamera(video, status, api);
  } });

  async function startCamera(video, status, api) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { status.textContent = 'La caméra n\'est pas disponible ici. Utilise la photo ou saisis l\'ISBN.'; video.hidden = true; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false });
      if (closed) { stream.getTracks().forEach((t) => t.stop()); return; }
      video.srcObject = stream; await video.play().catch(() => {});
    } catch { status.textContent = 'Accès à la caméra refusé. Utilise la photo ou saisis l\'ISBN.'; video.hidden = true; return; }
    const det = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['ean_13'] }) : null;
    const cv = document.createElement('canvas'); const ctx = cv.getContext('2d', { willReadFrequently: true });
    let busy = false;
    timer = setInterval(async () => {
      if (busy || done || !video.videoWidth) return; busy = true;
      try {
        let code = null;
        if (det) { const r = await det.detect(video); code = r[0] && toIsbn13(r[0].rawValue); }
        if (!code) { const k = Math.min(1, 960 / video.videoWidth); cv.width = Math.round(video.videoWidth * k); cv.height = Math.round(video.videoHeight * k); ctx.drawImage(video, 0, 0, cv.width, cv.height); code = scanImageData(ctx.getImageData(0, 0, cv.width, cv.height)); }
        if (code) found(code, api);
      } catch {} finally { busy = false; }
    }, 140);
  }
}
