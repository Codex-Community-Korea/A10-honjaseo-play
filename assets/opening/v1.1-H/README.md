# SECOND MAN · 최종 오프닝 · H + 레이트레이싱 / B 타이틀

## 게임용 오프닝

[최종 영상](SECOND-MAN-Opening-H-RT.mp4) · [마지막 10.05초](SECOND-MAN-Opening-H-RT-End.mp4) · [편집본](SECOND-MAN-Opening-H-RT.smmix)

짧은 교신음은 뺐다. 39초부터 잡음이 들린다. 원래 비교본 B의 17프레임이 끝난 43.833초부터 0.8초간 잡음이 이어진다. 44.633초부터 47.800초까지 1kHz 신호음만 남고 마지막 0.25초는 무음이다. 발췌본 기준으로는 5.833초에 글자가 고정되고 6.633초에 신호음이 시작된다.

B 타이틀에 3번 화면 끊김을 적용했다. 달과 글자에 함께 가로 밀림과 잔상이 생기며 부저가 시작되기 전에 모두 사라진다. SECOND가 먼저 잡히고 MAN의 마지막 글자가 세 프레임 사라졌다 돌아온다. 화면과 음향이 합쳐진 아래 MP4가 최종본이다.

[SECOND-MAN-Opening-H-RT.mp4](SECOND-MAN-Opening-H-RT.mp4) 한 파일을 재생한다. 1920×1080, 24fps, 48.05초, H.264 영상과 스테레오 AAC 음향을 담았다. 영어 독백, 음악, 추진음, 한국어 자막, 제목, 암전이 모두 포함된다. 게임에서 별도 음향이나 자막을 겹치지 않는다.

재생이 끝나거나 사용자가 건너뛸 때 영상을 정지하고 착륙 장면을 상대 시각 0초에서 시작한다. `data/prologue.json`의 V23 오프닝 시각은 비교 자료다. 게임 재생 중에는 WebGL, 레이트레이싱, 편집기를 로드할 필요가 없다.

## 편집과 비교

[37.5초부터 검수](http://127.0.0.1:49180/?cue=signal&look=i)할 수 있다. 음악 클립의 **잡음과 타이틀 신호음**은 전체 믹스에 적용된다. 개별 음원은 유지한다. **타이틀 편집 → 등장**은 B 글자별 수신으로 설정했다.

H 외피와 5기 분사, 20~28.205초 80° 축회전을 유지했다. 기체에 대해 태양광과 지구 반사광의 가림, 광택면의 1회 반사를 계산해 영상으로 저장했다.

프로젝트에서는 `src/opening/mix`에서 `node server.mjs`를 실행한다. 보관용 ZIP에서는 압축을 풀고 `node editor/mix/server.mjs`를 실행한다. [1080p 편집실](http://127.0.0.1:49180/?look=i&bake=1080)에서 **열기**로 `SECOND-MAN-Opening-H-RT.smmix`를 선택한다. 새 편집의 기본 외피는 H다. 이 저장본을 열면 레이트레이싱이 켜진다.

원본 프로젝트에서 서버가 실행 중일 때 `node check.mjs --onyx --bake`로 같은 1080p 영상을 다시 출력할 수 있다. 보관용 ZIP의 편집실도 동영상 내보내기를 지원한다.

음악은 [Air Force Strings의 바흐 〈Air〉 연주](https://commons.wikimedia.org/wiki/File:Air_-_Air_Force_Strings_-_United_States_Air_Force_Band.mp3)다. 독백은 OpenAI.fm Onyx로 생성한 AI 음성이다. 제목과 자막은 Pretendard를 사용했다.
