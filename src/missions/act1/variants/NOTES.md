# ACT 1 · 통신 모듈 설정 비교

사용자 선택은 가벼운 3단계 설정이다. 아래 세 규칙은 비교용이며 어느 안을 채택할지는 미결이다. 모두 설치대 △ 03을 대상으로 하고, 시간 제한 없이 단계마다 E로 확정한다.

| 시안 | 무엇을 보고 어떻게 푸나 | 비교할 점 |
|---|---|---|
| [A · 경로 연결](../index.mjs) | 동료가 지정한 설치대를 격자에서 찾고 송신과 수신의 출발점을 바꿔 중계점을 지난다. | 방향 조작이 쉽다. ACT 4에서도 선을 따라가면 비슷하게 느낄 수 있다. |
| [B · 광축 정렬](b.mjs) | A/D로 단자 둘을 함께 옮기고 W/S로 간격을 조절한다. 송신과 수신의 점선이 모두 실선이 되는 위치를 찾는다. 위치 → 간격 → 동시 조정 순이다. | **첫 추천**. 두 손잡이의 효과를 바로 볼 수 있고 ACT 2의 박자, ACT 4의 배선과 손동작이 구별된다. |
| [C · 파형 대조](c.mjs) | 동료의 기준 파형을 계속 보여 준다. A/D로 접점을 고르고 W/S로 통과·반전·역순 중 하나를 택한다. 접점은 2개 → 3개 → 4개로 늘어난다. | 동료와 신호를 주고받는 의미가 선명하다. 마지막에 위아래 반전과 좌우 역순을 헷갈리는지 살핀다. |

## 확인한 자료와 차별점

- [《사이버펑크 2077》 침투 프로토콜 플레이 안내 · PC Gamer](https://www.pcgamer.com/how-to-cyberpunk-2077-hacking-breach-protocol/)는 행과 열을 번갈아 고르며 제한 시간 안에 기호열을 완성하는 과정을 설명한다. 조작 결과를 그 자리에서 확인하는 점을 참고했다. 세 안 모두 문자 코드와 시간 제한을 뺐고 B·C는 입력 순서가 달라도 장치의 최종 상태로 판정한다.
- [《프래그마타》 체험기 · PlayStation.Blog](https://blog.playstation.com/2026/03/17/pragmata-hands-on-report-hack-and-blast-through-a-futuristic-city/)에서 경유하는 칸에 따라 효과가 추가된다. A는 경유지의 의미를 왕복 통신에 맞췄다. B·C는 경유지 선택과 전투 보상을 쓰지 않는다.
- [NASA 양방향 광통신 중계](https://www.nasa.gov/missions/tech-demonstration/laser-communications-relay-demonstration-lcrd-overview/)와 [빔 조준 설명](https://www.nasa.gov/technology/laser-communications-empowering-more-data-than-ever-before/)에서 양방향 전송과 좁은 빔을 정확히 겨누는 원리를 확인했다. B는 단자 두 개와 레일로 단순화했다. 실제 장비의 천체 추적 절차는 생략한다.
- [TI SN74LV8151](https://www.ti.com/product/SN74LV8151)의 출력 극성 제어에서 입력을 유지하거나 반전하는 동작을 가져왔다. 실제 부품은 여러 출력을 함께 전환한다. C의 접점별 독립 설정과 시간축 역순은 게임용 제안이다.

## 검증

저장소 루트에서 `node --test src/missions/act1/variants/variants.test.mjs`를 실행한다. 8개 테스트에서 입력 완주, 오답 복구, 범위 제한, 다른 조작 순서, 키 반복과 포커스 취소, 중복 마운트·해제를 확인했다. 실제 브라우저 판독성과 초행 시간은 통합 시 따로 확인한다.

- B의 한 해법은 `DDE → WWE → SAAE`다.
- C의 한 해법은 `WE → SDDWE → WDSDDSE`다.

초행자에게 “어떤 표시를 보고 E를 눌렀나요?”라고 묻고, 각 장치가 무엇을 조절하는지 설명할 수 있는지 비교한다.
