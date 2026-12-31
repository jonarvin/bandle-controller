// Spelar en bit av en låt. Bara en bit låter åt gången.
const audio = new Audio();
audio.preload = 'auto';
let timer;
let report = () => {};

export function loadClip(url) {
  if (audio.src === url) return;
  stopClip();
  audio.src = url;
}

export function stopClip() {
  clearInterval(timer);
  audio.pause();
  report('stopped');
  report = () => {};
}

/** onChange får 'playing', 'stopped' eller 'error'. Måste anropas direkt från ett klick. */
export function playClip(url, from, seconds, onChange) {
  loadClip(url);
  stopClip();
  const mine = report = onChange;
  audio.currentTime = from;
  audio.play().then(() => {
    if (report !== mine) return;
    onChange('playing');
    timer = setInterval(() => { if (audio.ended || audio.currentTime >= from + seconds) stopClip(); }, 10);
  }, () => {
    if (report !== mine) return; // avbruten av ett nyare klick
    report = () => {};
    onChange('error');
  });
}
