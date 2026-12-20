# SECOND MAN · Opening v1

사용자가 선택한 F안이다. 03 기체와 B형 패널 6장을 사용한다. 접근할 때와 근접 추적 중에 금속 반사가 짧게 보인다. 편집실의 G는 플레어 비교용이다.

| 파일 | 내용 |
|---|---|
| SECOND-MAN-Opening-v1.mp4 | 확정 영상 47.05초 · 1280×720 · 24fps · H.264/AAC |
| SECOND-MAN-Opening-v1.smmix | 타임라인, 조명 F와 영어 독백 6줄을 담은 편집본 |
| SECOND-MAN-Title-v1.png | 달과 두 줄 제목이 완전히 보이는 타이틀 원본 1280×720 |
| SECOND-MAN-Main-Capsule-v1.png | Steam 메인 캡슐 1232×706. 좌우 각 24px, 위아래 각 7px의 검은 여백만 제거했다. |
| SECOND-MAN-Title-v1.mp4 | 43.00~47.05초의 달과 타이틀. 음악과 암전이 포함된다. |

## 편집본 복원

프로젝트의 `src/opening/mix`에서 `node server.mjs`를 실행한다. [편집실](http://127.0.0.1:49180/)의 **열기**에서 `.smmix`를 선택한다. 내장 음악과 렌더러는 편집기에 포함된다.

보관용 ZIP에서 복원할 때는 압축을 풀고 Node.js가 설치된 환경에서 `node editor/mix/server.mjs`를 실행한다. 다른 편집실이 같은 포트 49180을 사용 중이면 먼저 종료한다. 같은 주소에서 편집본을 연다. 새로 저장할 때 파일명을 바꾸면 v1을 그대로 보관할 수 있다.

## 사용 자료

음악은 바흐의 〈Air〉를 [Air Force Strings](https://commons.wikimedia.org/wiki/File:Air_-_Air_Force_Strings_-_United_States_Air_Force_Band.mp3)가 연주한 녹음이다. 영어 독백은 OpenAI.fm Onyx로 만든 AI 음성이다. 제목과 자막은 Pretendard를 사용한다. 캡슐은 [Steam 상점 그래픽 자산 규격](https://partner.steamgames.com/doc/store/assets/standard?l=koreana)을 기준으로 저장했다.
