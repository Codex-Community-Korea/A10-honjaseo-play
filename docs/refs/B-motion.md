# B · 1인칭 이동과 착륙 연출

[오프닝부터 플레이](../../src/world/play.html) · [착륙 18.44초 비교](../../src/world/descent.html) · [동선과 조작](B-play.md)

## 적용한 부분

- [Valve의 Half-Life 시점](https://github.com/ValveSoftware/halflife/blob/master/cl_dll/view.cpp)에서 지면에 닿은 상태와 수평 속도에 따른 비대칭 상하 운동, [Quake 시점](https://github.com/id-Software/Quake/blob/master/WinQuake/view.c)에서 상하·좌우 이동과 시점 회전의 구분을 확인했다. B에서는 [충돌 처리 후 실제로 걸은 거리](../../src/world/play/walk.mjs)로 위상을 누적한다. 한 걸음에 한 번 아래로 눌리고 두 걸음에 한 번 좌우로 움직인다. 선내 보폭 76cm, 계단 61.5cm, 월면 117cm다. [시선 실험](../../src/world/play.html#motion)에서 ①–⑤ 모두 선내 고저차 약 7.4cm와 좌우 최대 이동 2.5cm를 유지한다. 자동 길 안내 후 시점에 회전을 더하므로 카메라가 고개를 돌려도 발이 가는 방향은 같다. ①은 기존 끄덕임과 기울기만 남긴다. ⑤는 좌우 회전과 한 박자 늦은 끄덕임을 가장 크게 준다. 720p 가로 화면에서 첫 2초 동안 100m 앞의 중앙점을 투영했을 때 가로 이동 범위는 ① 약 0px, ③ 약 19px, ⑤ 약 38px다. G는 몸 이동을 2~4배 키운 이전 비교판을 전환한다. T는 착륙과 보행을 전환한다. 벽을 밀거나 멈추면 잦아든다. 수치는 B 시안에서 정했다.
- [Xbox 접근성 안내](https://learn.microsoft.com/gaming/accessibility/accessibility-feature-tags)를 따라 보행과 착륙의 카메라 흔들림을 별도로 제어한다. Esc에서 보행은 켜짐·약하게·꺼짐, 착륙 진동은 켜짐·꺼짐이다. 사용자 선택에 따라 새로 열면 두 흔들림 모두 켜지고 ① 기존 시선과 흔들림 80%가 적용된다. 운영체제의 움직임 감소 설정과 별도로 동작한다.
- [NASA의 인체 치수와 작업 공간 지침](https://www.nasa.gov/reference/4-0-physical-characteristics-and-capabilities-vol-2/)에서 장비 착용과 동작에 필요한 여유를 확인했다. 서 있는 눈높이 1.61m와 착석 구도를 유지하고 머리 위 조종석 설비를 40cm, 통로 보와 조명을 19cm, 입구 상단을 13cm 올렸다. 조종석 중앙 설비 하단은 바닥 기준 약 1.77m에서 2.17m, 통로 보는 약 2.10m에서 2.29m가 됐다. 실제 우주선의 규격으로 해석하지 않는다.
- [오리온 해치 시험](https://www.nasa.gov/image-article/artemis-ii-astronauts-put-orions-side-hatch-to-the-test/)과 [A의 인계](A-airlock.md)를 참고했다. 두 장의 절곡 덮개는 A의 원본 형상을 쓴다. 손잡이와 세 걸쇠는 드러내고 수신부는 문틀에 고정했다. 첫 18% 구간에서 핀이 85mm 빠진 뒤 기존 미닫이 문이 내려간다. 내문을 가리던 승강기 외벽과 보강재에 개구부를 냈다. 양문 인터록을 유지하고 문짝 이동이 100% 끝나야 통과된다.
- [Quest 에어록](https://www.nasa.gov/image-article/nasa-astronaut-anne-mcclain-works-inside-u-s-quest-airlock/)과 A의 장비실을 보고 수납과 배선은 별도 검토로 남겼다. [기존](../../src/world/route.html?fit=0#gear)과 [선별 적용](../../src/world/route.html?fit=1#gear)은 같은 선내 좌표와 광원을 쓴다. 두 칸에만 눌린 천과 고정 띠, 버클, 종단까지 이어진 네 가닥의 선과 냉각 호스를 넣었다. 반복되는 금속 수납장이 덜 단조로워진다. 밝은 가방이 목적지보다 먼저 눈에 들어올 수 있어 채택 전 이동 시점에서 확인한다.

## 단독 귀환의 달리기

[NASA 월면 보행 기록](https://history.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.gaits.html)과 [아폴로 12 귀환 대화](https://history.nasa.gov/wp-content/uploads/static/history/alsj/UL12fullgallop.html)에서 번갈아 지면을 밀고 활공하는 동작, 방향 전환이나 정지 직전에 여러 보폭이 필요한 점을 확인했다. [단독 귀환](../../src/world/play.html#sprint)은 보폭을 1.17m에서 최대 1.72m로 늘린다. 활공 중에는 시선이 포물선을 그리고, 계단을 앞두고 보폭과 속력이 함께 줄어든다. 난간 사이에서는 보폭을 61.5cm로 줄인다. 두 발을 모아 뛰는 동작은 뺐다. 속도는 게임 연출용으로 ①에서 월면 2.36m/s에서 4.34m/s까지 올라간다. 실제 아폴로 기록의 속력과 다르다. 보행 진동은 기존의 80%로 낮췄다.

## 착륙 연출 근거와 협의안

영화는 제작진의 공개 설명을, 달 착륙은 NASA 자료를 검토했다. 영화 장면이나 음원은 게임에 넣지 않았다.

| 자료 | 관찰과 적용 |
|---|---|
| [퍼스트 맨 제작진](https://vfxvoice.com/first-man-an-effects-odyssey/) | 6축 짐벌과 LED 배경을 함께 움직였다. 기체 자세는 창밖의 수평선으로, 짧은 충격은 몸과 동료의 상대 운동으로 읽게 한다. |
| [인터스텔라 제작기](https://www.fxguide.com/fxfeatured/interstellar-inside-the-black-art/) | 촬영 중 창밖에 배경을 투사해 배우가 실제 대상을 보게 했다. 월면 통신대와 먼 능선의 이동 속도를 다르게 보이도록 실제 3D 공간을 이동한다. |
| [아폴로 13 발사 장면 해설](https://www.dga.org/craft/dgaq/issues/0704-winter-2007-2008/shot-to-remember-apollo-13) | 발사 구간의 진동과 순간적인 충격을 분리했다. B에서는 역추진 때 진동이 커지고 접지 한 번으로 멎게 한다. |
| [NASA 아폴로 11 재구성](https://www.nasa.gov/image-article/lunar-reconnaissance-orbiter-camera-simulates-view-from-lunar-module/) · [아폴로 17 먼지 기록](https://www.nasa.gov/wp-content/uploads/static/history/alsj/WOTM/WOTM-A17DustObscur.html) | 하강하며 보이는 지형과 분사 때문에 사라지는 표면을 구분했다. 먼지는 낮은 층으로만 퍼지며 게임에서는 접지 후 약 3초에 걷힌다. |

[비교판](../../src/world/descent.html)에서 0은 현재 플레이와 같은 경로다. 1–3으로 시간을 유지하며 전환한다. Space로 재생하고 H로 안내를 숨긴다. 9.30초와 11.55초에 고도계, 지평선과 통신대가 어떻게 보이는지 비교하고 18.44초에 동일한 구도로 돌아오는지 확인한다.

| 후보 | 변화와 판단 |
|---|---|
| ① 능선 접근 | 전진 43m와 기수 움직임. 지형이 떠오르는 동안 계기 읽기가 가장 편하다. |
| ② 편류 보정 · 추천 | ①에 옆으로 최대 16m 밀렸다가 자세를 바로잡는 동작을 더한다. 어긋난 수평선이 돌아오고 안테나가 멎어서 착지 순간이 분명하다. |
| ③ 먼지 장막 | ②에 9.1–15.2초 낮은 먼지 띠를 더한다. 접지 직전 시야가 가려져 불안하지만 가까운 지형도 잠시 사라진다. |

[플레이의 시안 비교](../../src/world/play.html#compare)에서는 ①이 기존 경로다. 위 세 안은 각각 ②·③·④에 대응하며, ⑤는 대각선에서 접근해 선회하는 안이다. [경로 계산](../../src/world/study/poses.mjs)을 공유한다. 경로와 수납·배선의 최종 채택은 보류한다.
