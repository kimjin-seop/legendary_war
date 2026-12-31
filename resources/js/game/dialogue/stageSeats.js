// 대화 무대 자리 계획(순수 함수): 세 명 이상이 말하는 장면에서 같은 인물이 좌우로 옮겨 다니지 않게 줄마다 설 자리를 미리 정한다.
// 두 명 이하 장면은 null 을 돌려주고 기존 규칙(dialogueLayout.pickSide)을 그대로 쓴다.
// - 처음 설 자리: 연달아 말하는 사람끼리 되도록 마주 보게(시오리·주인공은 왼쪽 우선) 장면 전체를 보고 고른다
// - 한 번 선 자리는 기억해 다시 말할 때도 그 자리. 다른 인물이 있으면 교체
// - 예외: 그 자리에 있는 인물이 바로 다음에 말하면(번갈아 사라짐) 이번만 맞은편에 선다
const MAX_PLAN = 12; // 자리 조합 전수 비교 상한(2^12)
const LEFT_COST = 2; // 시오리·주인공이 오른쪽에 설 때의 불이익(같은 쪽 맞교대 2회와 같음)
const flip = (s) => (s === 'left' ? 'right' : 'left');

// cast[i] = i 번째 줄에서 무대에 서는 화자 {id, left(왼쪽 우선), exit(말한 뒤 퇴장)} | null(지문·화면 밖 목소리·초상 없는 화자)
// 반환: 줄 번호별 'left'|'right'|null 배열, 두 명 이하면 null
export function planSeats(cast) {
    const ids = [...new Set(cast.filter(Boolean).map((c) => c.id))];
    if (ids.length <= 2) return null;
    const turns = cast.filter(Boolean).filter((c, i, a) => i === 0 || a[i - 1].id !== c.id);
    const seat = firstSeats(ids, turns);
    const stage = { left: null, right: null };
    return cast.map((c, i) => {
        if (!c) return null;
        let side = stage.left === c.id ? 'left' : stage.right === c.id ? 'right' : null;
        if (!side) {
            const next = cast.slice(i + 1).find((n) => n && n.id !== c.id)?.id;
            side = stage[seat.get(c.id)] && stage[seat.get(c.id)] === next ? flip(seat.get(c.id)) : seat.get(c.id);
            stage[side] = c.id;
        }
        if (c.exit) stage[side] = null;
        return side;
    });
}

function firstSeats(ids, turns) {
    const left = new Set(turns.filter((c) => c.left).map((c) => c.id));
    const pref = (id) => (left.has(id) ? 'left' : 'right');
    if (ids.length > MAX_PLAN) return new Map(ids.map((id) => [id, pref(id)]));
    const at = new Map(ids.map((id, i) => [id, i]));
    const pairs = turns.slice(1).map((c, i) => [at.get(turns[i].id), at.get(c.id)]);
    let best = 0;
    let bestCost = Infinity;
    for (let m = 0; m < 1 << ids.length; m += 1) { // 비트 1 = 오른쪽
        let cost = 0;
        pairs.forEach(([a, b]) => { if (((m >> a) & 1) === ((m >> b) & 1)) cost += 1; });
        ids.forEach((id, i) => { const right = (m >> i) & 1; if (left.has(id)) cost += right * LEFT_COST; else if (!right) cost += 0.01 / (i + 1); }); // 동점이면 먼저 말한 영웅이 오른쪽(기존 규칙)
        if (cost < bestCost) { bestCost = cost; best = m; }
    }
    return new Map(ids.map((id, i) => [id, (best >> i) & 1 ? 'right' : 'left']));
}
