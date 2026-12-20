# F · 선실과 월면 효과음

**2026-12-20 사용자 확정** · 비교판 ②의 녹음 19종과 `fx` 14개 설정을 B 플레이에 적용한다. B의 연출 비교 10개 항목에서 어느 시안을 선택해도 이 효과음 구성을 유지한다.

[교체 전후 듣기](../../assets/world/foley/compare.html) · [게임용 목록](../../assets/world/foley/manifest.json) · [녹음 26건의 출처와 편집 구간](../../assets/world/foley/credits.txt)

비교 파일을 Chrome이나 Edge에서 열고 구간을 누른다. **1**은 기존 Kenney, **2**는 교체본, **스페이스**는 재생과 정지다. 같은 22.8초 동작에 각 버전의 게임 음량과 속도를 적용했다. 비교용으로 소리를 하나씩 분리해 배치했다. 착지에서는 기체에 전해지는 충격만 들린다.

## 녹음 선택과 적용

| 비교 시작 | 장면 | 녹음에서 살린 부분 |
|---|---|---|
| 0.00초 | 공조와 선체 | [수력 발전소 환기음](https://freesound.org/people/Exacom/sounds/273193/)은 일정하게 흐르는 바람, [페리 갑판 아래](https://freesound.org/people/blaukreuz/sounds/398850/)는 구조물을 타고 오는 저음이다. 다른 길이로 이어 붙여 반복이 겹치지 않게 했다. |
| 1.40초 | 착지와 버클 | [금속 충격](https://freesound.org/people/7of9Designs/sounds/640204/) 뒤 [헐거운 판이 떠는 소리](https://freesound.org/people/IENBA/sounds/849797/)를 약하게 남겼다. [안전벨트](https://freesound.org/people/RutgerMuller/sounds/50900/)가 튕겨 나오는 소리는 오른쪽에 놓았다. |
| 4.12초 | 선내 보행 | [속이 빈 금속판 위 부츠](https://freesound.org/people/BlondPanda/sounds/778410/)의 낮은 울림 위에 [발판 접촉음](https://freesound.org/people/IENBA/sounds/834029/)을 짧게 겹쳤다. 좌우에 다른 걸음을 썼다. |
| 6.41초 | 조작판과 장비 | [누름 버튼](https://freesound.org/people/xkeril/sounds/613919/), [바이저](https://freesound.org/people/rylandbrooks/sounds/328103/), [가방 걸쇠](https://freesound.org/people/rsellick/sounds/545521/)에서 누르기와 맞물리기를 구분했다. 헬멧에는 천이 스치는 소리가 먼저 온다. |
| 8.86초 | 해치와 압력 전환 | 열차 공압문 [닫힘](https://freesound.org/people/Yoyodaman234/sounds/349136/)과 [열림](https://freesound.org/people/Yoyodaman234/sounds/349135/)에서 이동과 걸림을 따로 골랐다. 날카롭게 긁히는 소리를 빼고 [압축 공기](https://freesound.org/people/unfa/sounds/211096/)가 빠지는 꼬리를 살렸다. |
| 13.42초 | 월면 보행 | [건조한 암반](https://freesound.org/people/Vrymaa/sounds/770084/)과 [흙길](https://freesound.org/people/simonjeffery13/sounds/750796/)에서 밟히는 순간만 썼다. 자갈 고음을 줄여 수트 안으로 전달되는 진동처럼 들리게 했다. |
| 15.64초 | 무전기와 계전기 | [무전기 버튼](https://freesound.org/people/IENBA/sounds/828202/), [송신 종료음](https://freesound.org/people/LukaCafuka/sounds/760245/), [단파 잡음](https://freesound.org/people/zmobie/sounds/257880/), [계전기](https://freesound.org/people/xdrav/sounds/112844/)를 썼다. 이상 신호와 혼동될 수 있는 멜로디는 제외했다. |
| 18.38초 | 짧은 배기와 저장 | `vent`는 같은 공기 녹음을 1.65초로 줄인 예비 설정이다. 본편 감압·가압은 모두 `air`를 2.8초 사용한다. 저장은 버튼을 낮춰 왼쪽에서 재생한다. |

## B 인계와 검수

- Freesound 원문에서 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 표기를 확인한 공개 고음질 MP3 미리듣기를 썼다. 녹음 구간의 속도·주파수 대역·음량을 조정하고 겹쳤다. 별도 음원을 합성하지 않았다. 비교용 기존 음원은 Kenney의 [Impact](../../assets/world/kenney/impact-sounds.txt), [Interface](../../assets/world/kenney/interface-sounds.txt), [Sci-Fi](../../assets/world/kenney/sci-fi-sounds.txt) 팩이다.
- 기존 키 19개에 48 kHz, 16비트 모노 WAV 19개를 연결했다. `fx` 설정은 14개다. 목록과 출처를 포함해 **2,849,307바이트**다. 비교용 HTML은 게임에 넣지 않는다. B의 부저·역추진 2종·착지 주음·신호음·통신 잡음·호흡과 음악은 그대로 둔다.
- [B 재생 코드](../../src/world/play/sound.js) 기준으로 선내 0.74배속에서 한 걸음은 0.41~0.42초, 월면 0.79배속에서는 0.44~0.46초다. 공조와 선체의 반복 주기는 12.60초와 11.47초다. 두 반복 경계의 샘플 차이는 각 녹음 전체의 인접 샘플 차이 95백분위보다 작았다.
- Chrome에서 기존·교체본 각 19개를 디코딩하고 같은 시각에 재생했다. 교체본 비교 음원의 최대 진폭은 0.200으로 클리핑이 없었다. 구간 이동, 두 트랙 동시 시작, 전환, 정지, 끝에서 다시 재생, 화면 폭 360px을 확인했다.
- [플레이 빌드](../../src/world/play.html), 착륙 비교, 선실 미리보기에서 배포 WAV 19개의 데이터와 출처를 대조했다. Chrome 오프라인 플레이에서 19개 디코딩과 두 배경음 시작을 확인했다. **3**을 길게 누르고 W로 걸어 금속 발판 좌우, **4**를 길게 누르고 W로 걸어 월면 좌우가 각각 재생되는지 확인했다.

## 확정 후 통합 검수

- [B 본편](../../src/world/play.html)과 배포 ZIP의 `SECOND-MAN.html`을 비교했다. 상대 경로를 맞추면 두 파일이 일치했다. 두 곳 모두 F 19종, B 7종, 출처를 포함한다. 기존 Kenney OGG는 0개다. 오프닝 영상과 배경음악 두 곡도 압축 파일에서 원본과 일치했다.
- 기본 조합의 착륙부터 두 번째 귀환까지 60fps로 진행했다. 세 퍼즐의 테스트 입력을 사용하고 교신 재시험, 공동 귀환, 기록 저장, 배선과 유도등, 전력 공급 완료, 실종, 두 번 호출, 단독 귀환과 호흡 종료 순서를 확인했다. 이는 자동 진행 검수이며 초행 플레이 시간 측정에 쓰지 않는다.
- 해당 동작에 [B 재생 코드](../../src/world/play/sound.js)와 [음악 전환](../../src/world/play/score.mjs)을 적용해 Chrome에서 32 kHz 스테레오로 오프라인 렌더했다. 효과음 26종 모두 재생됐다. 감압·가압 4회, 두 교신에 긴 음 1회와 3·1·3 두 번씩, 마지막 호흡 1회다. 두 곡을 포함한 최대 진폭은 0.568이었다. 오프닝은 별도 동영상이어서 이 측정에서 제외했다.
- 첫 검수에서 두 번째 귀환의 공조가 헬멧을 벗는 즉시 커지는 문제를 발견했다. B 수정 후 월면에서 공조가 꺼지고, 공동 귀환에서는 정상으로 복귀하며, 단독 귀환에서는 착석 후 호흡 시작 5.35초부터 1.55초에 걸쳐 복귀하는지 다시 확인했다.
- 실제 헤드폰의 저음과 장시간 반복 보행 피로도는 아직 평가하지 않았다. 게임 재생 코드와 배포 빌드는 B가 담당한다.
