# 대사 줄 단위 장면 효과 (DIALOGUE_SCENE_EFFECTS)

작성: 윤프론(FE), 2026-11-03. 구현: `resources/js/game/dialogue/lineFx.js`, 초상·글자 연출은 `lineActing.js`(2026-12-31 추가).
적용 화면: `scenes/Dialogue.js`(스테이지 전·후 컷신, 튜토리얼, 프롤로그), `ui/BattleDialogue.js`(전투 중 이벤트 대사 오버레이).

## 원칙

- 모든 필드는 **선택**이다. 필드가 없으면 기존과 똑같이 동작한다.
- 효과는 그 줄이 **처음 화면에 나올 때 1회**만 재생된다. 같은 줄의 다음 쪽으로 넘기거나 화면을 회전·리사이즈해도 다시 재생되지 않는다.
- 값이 틀리거나 키가 없으면 그 효과만 건너뛰고 대사는 그대로 진행된다. 콘솔에는 키별로 `console.warn`이 1회 찍힌다.
- 스킵 버튼, ESC, 마지막 줄 종료, 재배치 때는 암전 덮개를 투명하게 되돌리고 화면 흔들림을 즉시 멈춘다. 끝난 뒤에 효과가 남지 않는다.
- 설정에서 효과를 최소로 했거나(fxLevel 2) 즉시 모드(빠른 진행·스킵 중)이면 shake와 flash는 생략된다. fade는 애니메이션 없이 최종 상태로 바로 바뀐다.

## 필드

줄 객체(`lines[]`의 각 항목, `speaker`/`expr`/`text`와 같은 수준)에 아래 필드를 쓴다.

| 필드 | 값 | 동작 | Dialogue 씬 | 전투 대사 |
|------|-----|------|:---:|:---:|
| `sfx` | audio 슬롯 키 문자열 (예: `"sfx_battle_clash"`) | 줄이 나올 때 효과음을 1회 재생한다. 슬롯이 없으면 생략하고 warn 1회. | O | O |
| `shake` | `true`(= `"medium"`) / `"light"` / `"medium"` / `"heavy"` | 화면 흔들림. light 150ms, medium 260ms, heavy 420ms. | O | O |
| `bg` | 배경 논리 키 `bg.<set>.<name>` (예: `"bg.imjin.fortress"`) | 배경을 크로스페이드로 바꾼다. 이후 줄에도 유지된다. manifest에 없는 키면 현재 배경을 유지하고 warn 1회. | O | X (배경 층이 없어 무시, warn 1회) |
| `fade` | `"out"` / `"in"` / `"flash"` | out: 0.6초 동안 배경과 초상화가 검게 어두워지고, 이 줄 동안 유지된다. in: 검은 화면에서 0.6초 동안 밝아진다. flash: 흰 섬광(0.26초). | O | O |
| `blackout` | `true` / `false` | true면 이 줄 동안 배경과 초상화를 즉시 검게 가린다. 대사 패널과 캡션은 보인다. 암전 위 내레이션에 쓴다. | O | O |

### 초상·글자 연출 필드 (Dialogue 씬 전용, 2026-12-31)

전투 대사는 지원하지 않는다(서버 화이트리스트에도 없음).

| 필드 | 값 | 동작 |
|------|-----|------|
| `act` | `"enter"` | 화자 초상이 자기 쪽 화면 밖에서 들어온다(약 0.4초). 이미 서 있던 화자도 다시 들어온다. |
| | `"exit"` | 글자가 다 나온 뒤 자기 쪽 화면 밖으로 나간다. 대사 글은 클릭할 때까지 남는다. |
| | `"step_in"` | 앞으로 나서며 커진다(최대 1.12배). 이 줄 동안 유지되고 다음 줄에서 돌아온다. |
| | `"jump"` / `"shiver"` / `"recoil"` | 한 번 튀어 오름 / 약 0.6초 떨림 / 뒤로 밀렸다가 돌아옴. |
| `style` | `"shout"` | 글자 1.25배, 타이핑 2배 빠르게, `shake: "light"` 1회. 줄에 `shake`가 있으면 그 값만 쓴다. |
| | `"whisper"` | 글자 0.85배, 타이핑 1.8배 느리게, 흐리게. |
| `emote` | `"surprise"` `"question"` `"anger"` `"sweat"` `"silence"` | 화자 머리 바깥쪽에 느낌표·물음표·핏대·땀방울·말줄임표를 약 1.5초 표시한다. |
| `pause` | 숫자 0~2000 (ms) | 대사창을 비우고 기다린 뒤 줄이 나온다. 이 줄의 다른 효과도 멈춤 뒤에 시작한다. 클릭하면 바로 나온다. 배속 설정만큼 짧아진다. |
| `cut` | `true` | 글자가 다 나오고 0.25초 뒤 클릭 없이 다음 줄로 넘어간다. 마지막 줄에서는 무시한다. |
| `bgm` | 음악 슬롯 키 / `"stop"` | 음악을 0.7초 동안 바꾸거나 끈다. 이후 줄에도 유지되고, 장면이 끝나거나 건너뛰면 장면 시작 때의 음악으로 돌아간다. |

- `offscreen: true`는 화면 밖에서 들리는 목소리다. 이름표와 글은 그대로 나오고 화자 초상은 띄우지 않는다. 이미 서 있는 초상은 표정과 자리를 그대로 두고 모두 어둡게 하며, 다음 화자가 말하면 그 초상이 밝아진다. `act`·`emote`는 무시하고 나머지 필드(`style`·`shake`·`sfx`·`pause`·`cut`·`bgm` 등)는 함께 쓸 수 있다. 회전·리사이즈해도 초상이 나타나지 않는다. 예: `{ "speaker": "npc:huang_gai", "text": "한당아아!", "offscreen": true, "style": "shout" }`
- 지문(`caption`/`narrator`)과 초상이 없는 화자는 `act`·`emote`를 조용히 건너뛴다. `style`·`pause`·`cut`·`bgm`은 지문에도 적용된다.
- `cut` 줄은 읽을 시간이 타이핑 시간뿐이므로 짧은 문장에만 쓴다. `exit`와 함께 쓰면 퇴장과 다음 줄이 겹친다.
- 효과 최소(fxLevel 2): `act` 움직임, `shout` 흔들림, `pause`를 생략하고 `cut`은 클릭을 기다린다. `exit` 초상은 다음 줄에서 사라진다. 글자 크기·흐림, `emote`(움직임 없이 표시), `bgm`은 그대로 적용된다.
- 로그·건너뛰기 창이 열려 있는 동안 `pause`와 `cut`은 넘어가지 않는다.
- 장면의 첫 줄은 원래 글자가 한 번에 나온다. 첫 줄에 `style`·`pause`·`cut`이 있으면 타이핑한다.
- 회전·리사이즈로 다시 그릴 때는 이미 나온 줄의 1회 효과(`sfx`·`shake`·`flash` 포함)를 재생하지 않고, 유지되는 상태(`bg`·암전·`step_in` 자세·`bgm`·무대에 서 있던 초상)만 되살린다. `exit`로 퇴장한 초상은 다시 세우지 않는다. `pause` 도중이면 멈춤부터 다시 시작한다.

### 초상 자리 (자동, 필드 없음)

- 두 명 이하가 말하는 장면은 기존 규칙(시오리·주인공 왼쪽, 그 외 오른쪽, 겹치면 맞은편)을 그대로 쓴다.
- 세 명 이상이면 `dialogue/stageSeats.js`가 장면 전체의 화자 순서를 보고, 연달아 말하는 사람끼리 되도록 마주 보게 첫 자리를 정한다. 한 번 선 자리는 기억해 다시 말할 때도 그 자리에 서고, 다른 인물이 있으면 교체한다.
- 예외로, 그 자리에 있는 인물이 바로 다음에 말하면 번갈아 사라지지 않도록 이번에는 맞은편에 선다. 자리가 두 개뿐이라 셋이 돌아가며 말하면 이 이동은 남는다.

### 덮개 범위와 해제

- 암전 덮개는 **배경과 초상화 위, 대사 패널·이름표·캡션·버튼 아래**에 놓인다. 검은 화면에서도 글자는 읽힌다.
- `fade:"out"`과 `blackout:true`는 **그 줄에서만** 유지된다. 다음 줄에 `fade`/`blackout`이 없으면 0.3초 동안 원래 화면으로 돌아온다.
  - 여러 줄 동안 계속 어둡게 하려면 각 줄에 `"blackout": true`를 쓴다.
  - 암전 뒤 밝아지게 하려면 다음 줄에 `"fade": "in"`을 쓴다.
- `fade`와 `blackout`이 함께 있으면 `blackout`이 우선한다.

## 예시

```json
{ "speaker": "caption", "text": "그날 밤, 진주성.", "blackout": true },
{ "speaker": "caption", "text": "성벽 아래로 횃불이 늘어섰다.", "fade": "in", "bg": "bg.imjin.fortress", "sfx": "sfx_battle_rumble" },
{ "speaker": "hero:kim_si_min", "expr": "angry", "text": "성문을 지켜라!", "shake": "heavy", "sfx": "sfx_battle_clash" },
{ "speaker": "shiori", "text": "…폐하, 그 안까지만.", "fade": "flash" }
```

```json
{ "speaker": "hero:zhou_yu", "text": "설마 그자가 벌써", "act": "recoil", "emote": "surprise", "cut": true },
{ "speaker": "shiori", "expr": "serious", "text": "…쉿. 듣고 있어요.", "pause": 800, "style": "whisper", "bgm": "stop" },
{ "speaker": "hero:zhou_yu", "expr": "angry", "text": "불을 놓아라!", "act": "step_in", "style": "shout", "bgm": "bgm_battle" }
```

## 장면 필드 `rev` (다시 보여 주기)

줄이 아니라 `scenes[]` 항목에 쓰는 선택 필드다. 정수만 받는다.

- 스테이지 전·후 장면은 한 번 보면 계정별로 기록돼 다시 나오지 않는다. `rev`가 있으면 `id@rev`로 기록하므로, 대본을 고친 뒤 `rev`를 새로 넣거나 올리면 이미 본 사람에게도 한 번 더 나온다.
- `rev`가 없거나 정수가 아니면 기존처럼 `id`로 기록한다. `rev`를 지우면 옛 `id` 기록을 다시 따른다.
- 예: `{ "id": "ch12_s5_post", "rev": 3, "stage_code": "ch12_s5", ... }`

## 사용 가능한 값 참고

- `sfx`: `public/assets/audio/manifest.json`의 slots 키. 예: `sfx_battle_clash`, `sfx_battle_rumble`, `sfx_battle_roar`, `sfx_battle_charge`, `sfx_battle_gallop`, `sfx_battle_arrow`, `sfx_battle_fall`, `sfx_fire`, `sfx_hit_crit`, `sfx_hit_normal`, `sfx_skill_cutin`, `sfx_defeat`, `sfx_victory`.
- `bgm`: 같은 파일의 음악 슬롯. 2026-12-31 기준 `bgm_battle`, `bgm_gacha`, `bgm_lobby`, `bgm_map`, `bgm_result`, `bgm_title`.
- `bg`: `public/assets/manifest.json`의 `bg.<set>.<name>` 키. 예: `bg.archive.hall`, `bg.imjin.fortress`, `bg.imjin.fleet_dawn`. 장면 단위 배경(`scenes[].bg`)과 같은 키 체계를 쓴다.

## 데이터 경로와 제약

- **Dialogue 씬**: `resources/js/game/data/dialogue/*.json` 줄 객체를 그대로 읽으므로 필드를 쓰면 바로 적용된다. 원본은 `database/data`(송서사)이고 `sync_dialogue_data.mjs`로 복사한다.
- **전투 대사(story_dialogue 이벤트, 서버 `app/Game/BattleStory.php`)와 전투 중 `say` cue(`app/Game/Cues.php`)**: 줄 출력 화이트리스트(`speaker`/`expr`/`text`/`is_invented`) 외에 `sfx`/`shake`/`bg`/`fade`/`blackout`을 `BattleStory::lineFx`가 검증해 통과시킨다(2026-11-03). 허용 값: `sfx` 소문자·숫자·밑줄 1~48자, `shake` true/light/medium/heavy, `bg` `bg.<set>.<name>`(64자 이하), `fade` out/in/flash, `blackout` bool. 값이 틀린 필드는 그 필드만 서버가 버리고 대사는 그대로 나간다. `bg`는 전투 대사에 배경 층이 없어 FE가 무시한다. FE(`ui/BattleDialogue.js`)는 이미 받을 준비가 되어 있다.
- 기존 대사 JSON은 수정하지 않았다. 필드를 실제로 넣는 작업은 송서사가 한다.
