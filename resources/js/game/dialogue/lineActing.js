// 대사 줄 단위 초상·글자 연출(선택 필드: act·style·emote·pause·cut·bgm·offscreen). 스키마·값은 docs/DIALOGUE_SCENE_EFFECTS.md.
// 사용처: scenes/Dialogue.js 만(전투 대사 오버레이는 미지원). 필드가 없으면 아무것도 하지 않는다.
// 움직임은 초상 컨테이너(p.c, 화자 강조 트윈이 사용) 안쪽의 p.body 에만 건다 -> 강조·등장·표정 교체 트윈과 섞이지 않고 (0,0)·배율 1 로 되돌리기만 하면 원상태.
// 초상 레이어는 대사 패널 아래라 표시·초상이 대사 글자를 가리지 않는다.
import { L } from '../layout.js';
import { makeText } from '../ui/common.js';
import { isInstant } from '../ui/motion.js';
import { settings } from '../settings.js';
import { silhouetteH } from './dialogueLayout.js';

const ACTS = ['enter', 'exit', 'step_in', 'jump', 'shiver', 'recoil'];
const EMOTES = ['surprise', 'question', 'anger', 'sweat', 'silence'];
// size = 본문 글자 배율, type = 글자당 시간 배율, alpha = 본문 투명도
export const LINE_STYLES = { shout: { size: 1.25, type: 0.5, alpha: 1 }, whisper: { size: 0.85, type: 1.8, alpha: 0.72 } };
const PAUSE_MAX = 2000;
export const CUT_MS = 250;
const EMOTE_MS = 1300;
const STEP_SCALE = 1.12;

const warned = new Set();
const bad = (field, v, allow) => {
    const k = `${field}:${v}`;
    if (!warned.has(k)) { warned.add(k); console.warn(`[dialogue] ${field} 값 오류: ${v} (${allow}, 생략)`); }
    return null;
};
const pick = (field, v, list) => (v == null || v === '' ? null : list.includes(v) ? v : bad(field, v, list.join('|')));

// 줄 -> 검증된 연출 값(잘못된 값은 null/0/false + warn 1회). hasBgm(key) = 음악 슬롯 존재 여부
export function readActing(line, hasBgm = () => false) {
    const { pause, cut, bgm } = line ?? {};
    const flag = (field, v) => (v == null || typeof v === 'boolean' ? v === true : bad(field, v, 'true|false') ?? false);
    const offscreen = flag('offscreen', line?.offscreen); // 화면 밖 목소리: 초상을 건드리지 않으므로 act·emote 는 무시
    return {
        offscreen,
        act: offscreen ? null : pick('act', line?.act, ACTS),
        style: pick('style', line?.style, Object.keys(LINE_STYLES)),
        emote: offscreen ? null : pick('emote', line?.emote, EMOTES),
        pause: pause == null ? 0 : Number.isFinite(pause) && pause >= 0 && pause <= PAUSE_MAX ? pause : bad('pause', pause, `0~${PAUSE_MAX}`) ?? 0,
        cut: flag('cut', cut),
        bgm: bgm == null || bgm === '' ? null : bgm === 'stop' || (typeof bgm === 'string' && hasBgm(bgm)) ? bgm : bad('bgm', bgm, '음악 슬롯 키|stop'),
    };
}

export class LineActing {
    // portraits = Dialogue 씬의 side -> p 맵(퇴장하면 여기서 뺀다)
    constructor(scene, lay, portraits) {
        this.scene = scene;
        this.lay = lay;
        this.portraits = portraits;
        this.posed = null; // 이 줄에서 움직인 초상
        this.emoteC = null;
        this.leaving = null; // 이 줄이 끝나면 퇴장할 초상
        this.gone = new Set(); // 퇴장 중(맵에서는 이미 빠짐)
    }

    reduced() { return isInstant() || settings.get().fxLevel === 2; }

    kill(target) { this.scene.tweens.killTweensOf(target); }

    dims(p) {
        const h = p.img?.displayHeight || silhouetteH(this.lay);
        return { h, w: p.img?.displayWidth || h * 0.6 };
    }

    offX(p) { const m = this.lay.portraitMaxW / 2 + 24; return p.side === 'left' ? -(p.c.x + m) : L.lw - p.c.x + m; }

    // 새 줄 시작: 직전 줄의 표시 제거, 자세 원위치, (효과 최소에서 남아 있던) 퇴장 처리
    settle() {
        this.dropEmote();
        if (this.leaving) this.leave(true);
        const b = this.posed?.body;
        this.posed = null;
        if (!b?.active) return;
        this.kill(b);
        const rest = { x: 0, y: 0, scale: 1, angle: 0 };
        if (this.reduced()) b.setPosition(0, 0).setScale(1).setAngle(0);
        else this.scene.tweens.add({ targets: b, ...rest, duration: 180, ease: 'Sine.easeOut' });
    }

    // resumed = 회전·리사이즈로 같은 줄을 다시 그림: 움직임 없이 유지되는 상태(step_in 자세, exit 예약)만 복원
    play(p, { act, emote }, resumed = false) {
        if (!p?.body?.active) return; // 지문·초상 없는 화자
        if (act === 'exit') this.leaving = p;
        else if (act && !this.reduced()) this.pose(p, act, resumed);
        if (emote && !resumed) this.showEmote(p, emote);
    }

    pose(p, act, resumed) {
        const b = p.body;
        const inward = p.side === 'left' ? 1 : -1;
        const { h } = this.dims(p);
        const add = (cfg) => this.scene.tweens.add({ targets: b, ...cfg });
        if (act === 'step_in') {
            // 머리가 상단 버튼 줄 아래에 머무는 만큼만 커진다
            const scale = Math.max(1, Math.min(STEP_SCALE, (this.lay.baseY - this.lay.band.y) / h));
            const x = inward * this.lay.portraitMaxW * 0.08;
            this.posed = p;
            this.kill(b);
            if (resumed) b.setPosition(x, 0).setScale(scale); else add({ x, y: 0, angle: 0, scale, duration: 300, ease: 'Back.easeOut' });
            return;
        }
        if (resumed) return;
        this.posed = p;
        this.kill(b);
        b.setPosition(0, 0).setScale(1).setAngle(0);
        if (act === 'enter') { b.x = this.offX(p); add({ x: 0, duration: 420, ease: 'Cubic.easeOut' }); }
        if (act === 'jump') add({ y: -Math.max(14, h * 0.07), duration: 110, ease: 'Quad.easeOut', yoyo: true });
        if (act === 'shiver') { b.x = -4; add({ x: 4, duration: 45, ease: 'Sine.easeInOut', yoyo: true, repeat: 6, onComplete: () => b.setX(0) }); }
        if (act === 'recoil') add({ x: -inward * this.lay.portraitMaxW * 0.14, angle: -inward * 4, duration: 110, ease: 'Quad.easeOut', yoyo: true, hold: 160 });
    }

    // 글자가 다 나온 뒤: 퇴장(효과 최소·재배치 복원에서는 글을 읽는 동안 남겨 두고 다음 줄에서 치운다)
    lineDone(still = false) { if (this.leaving && !still && !this.reduced()) this.leave(); }

    leave(now = false) {
        const p = this.leaving;
        this.leaving = null;
        if (this.portraits.get(p.side) === p) this.portraits.delete(p.side);
        if (!p.c.active) return;
        if (now) { p.c.destroy(); return; }
        this.kill(p.body);
        this.gone.add(p);
        this.scene.tweens.add({ targets: p.body, x: this.offX(p), alpha: 0, duration: 420, ease: 'Cubic.easeIn', onComplete: () => { this.gone.delete(p); p.c.destroy(); } });
    }

    // ---- 감정 표시(코드로 그림) ----
    dropEmote() {
        const c = this.emoteC;
        this.emoteC = null;
        this.emoteTimer?.remove();
        this.emoteTimer = null;
        if (!c?.active) return;
        this.kill(c);
        c.destroy();
    }

    showEmote(p, kind) {
        this.dropEmote();
        const { w, h } = this.dims(p);
        const r = Math.max(17, Math.min(32, h * 0.075));
        const out = p.side === 'left' ? -1 : 1;
        // 머리 바깥쪽 옆. 화면 안 + 상단 버튼 줄 아래로 제한(좌표는 초상 바닥 중앙 기준)
        const wx = Math.max(L.safe.l + r + 6, Math.min(L.lw - L.safe.r - r - 6, p.c.x + out * w * 0.32));
        const y = Math.max(this.lay.band.y + r - this.lay.baseY, -h * 0.86);
        const c = this.scene.add.container(wx - p.c.x, y, this.drawEmote(kind, r));
        p.body.add(c);
        this.emoteC = c;
        if (this.reduced()) { this.emoteTimer = this.scene.time.delayedCall(EMOTE_MS, () => this.dropEmote()); return; }
        c.setScale(0.3);
        this.scene.tweens.add({ targets: c, scale: 1, duration: 180, ease: 'Back.easeOut' });
        this.emoteTimer = this.scene.time.delayedCall(EMOTE_MS, () => this.scene.tweens.add({ targets: c, alpha: 0, duration: 220, onComplete: () => this.dropEmote() }));
    }

    drawEmote(kind, r) {
        const g = this.scene.add.graphics();
        const ink = 0x0b1020;
        g.fillStyle(0xfff8e6, 1).lineStyle(2, ink, 1).fillCircle(0, 0, r).strokeCircle(0, 0, r);
        const u = r / 20;
        if (kind === 'surprise' || kind === 'question') {
            const t = makeText(this.scene, 0, 0, kind === 'surprise' ? '!' : '?', { size: 20, bold: true, color: kind === 'surprise' ? '#c8321e' : '#1f4fa0', origin: [0.5, 0.5] });
            return [g, t.setFontSize(Math.round(r * 1.5))];
        }
        if (kind === 'silence') {
            g.fillStyle(ink, 1);
            [-8, 0, 8].forEach((x) => g.fillCircle(x * u, 0, 2.6 * u));
        } else if (kind === 'sweat') {
            const drop = (x, y, k) => g.fillStyle(0x3f9be0, 1).fillCircle(x * u, (y + 3 * k) * u, 5 * k * u).fillTriangle((x - 4.6 * k) * u, (y + 1.2 * k) * u, (x + 4.6 * k) * u, (y + 1.2 * k) * u, x * u, (y - 9 * k) * u);
            drop(-4, 1, 1.1);
            drop(7, -3, 0.75);
        } else { // anger: 네 갈래 핏대
            g.lineStyle(3.2 * u, 0xd0281c, 1);
            [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
                g.beginPath().moveTo(sx * 11 * u, sy * 4 * u).lineTo(sx * 5 * u, sy * 5 * u).lineTo(sx * 4 * u, sy * 11 * u).strokePath();
            });
        }
        return [g];
    }

    // 건너뛰기·ESC·종료: 표시·움직임·퇴장 중 초상 즉시 정리
    clear() {
        this.dropEmote();
        this.leaving = null;
        this.gone.forEach((p) => { this.kill(p.body); p.c.destroy(); });
        this.gone.clear();
        const b = this.posed?.body;
        this.posed = null;
        if (b?.active) { this.kill(b); b.setPosition(0, 0).setScale(1).setAngle(0); }
    }
}
