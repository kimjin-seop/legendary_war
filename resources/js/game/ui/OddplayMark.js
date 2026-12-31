// oddplay 포털 링크(새 창). 타이틀·로그인·회원 가입 화면에만 올리는 DOM 오버레이(캔버스 입력과 분리, 씬 shutdown 시 제거).
// 게임 컨테이너(Battle.vue z-index 50) 위에 두고, 모달(설정·설치 안내·알림)이 열려 있는 동안에는 숨긴다. 누름·키 입력은 게임으로 넘기지 않고, 마우스·터치로 눌러도 포커스를 남기지 않는다.
const STYLE_ID = 'oddplay-mark-style';
const CSS_TEXT = `
.oddplay-mark { position: fixed; z-index: 55; left: calc(16px + env(safe-area-inset-left, 0px)); top: calc(16px + env(safe-area-inset-top, 0px)); display: flex; align-items: center; box-sizing: border-box; height: 40px; padding: 0 10px; border-radius: 8px; background: rgba(12, 8, 6, .55); }
.oddplay-mark img { display: block; width: auto; height: 27px; }
@media (max-width: 640px), (max-height: 500px) {
  .oddplay-mark { left: calc(10px + env(safe-area-inset-left, 0px)); top: calc(10px + env(safe-area-inset-top, 0px)); }
  .oddplay-mark img { height: 21px; }
}
`;

export function addOddplayMark(scene) {
    if (!document.getElementById(STYLE_ID)) {
        const s = document.createElement('style');
        s.id = STYLE_ID;
        s.textContent = CSS_TEXT;
        document.head.appendChild(s);
    }
    const a = document.createElement('a');
    a.className = 'oddplay-mark';
    a.href = 'https://www.oddplay.kr/';
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('aria-label', 'oddplay 게임 포털 (새 창)');
    const img = document.createElement('img');
    img.src = '/assets/brand/oddplay-logo.svg';
    img.alt = '';
    img.draggable = false;
    a.appendChild(img);
    for (const t of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown', 'keyup']) {
        a.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'mousedown') e.preventDefault(); if (t === 'click') a.blur(); });
    }
    document.body.appendChild(a);
    // Modal 은 닫힘 이벤트가 없어 폴링(DomInput.bindInputsToModal 과 같은 방식)
    const sync = () => { a.style.visibility = scene.modalCount > 0 ? 'hidden' : ''; };
    scene.events.on('modal-open', sync);
    const id = setInterval(sync, 250);
    scene.events.once('shutdown', () => { clearInterval(id); scene.events.off('modal-open', sync); a.remove(); });
    sync();
}
