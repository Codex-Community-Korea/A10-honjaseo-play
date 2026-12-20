# SECOND MAN · 영어 독백 제작

[음성 제작 열기](http://127.0.0.1:49179/) · [오프닝 편집기](../editor.html) · [영어와 한글 원문](../../../data/prologue.json)

## 사용자 선택 · A Onyx

[21.025초 이어 듣기](onyx/Onyx-preview.wav) · [47.05초 타임라인](onyx/Onyx-47s.wav) · [D와 D2용 음성 묶음](onyx/SECOND-MAN.voices.json) · [개별 WAV 6개](onyx/Onyx-WAV.zip)

2026-12-20 사용자가 A안을 선택했다. 승인한 첫 대사의 WAV를 그대로 사용했고, 나머지 다섯 줄은 같은 Onyx와 연기 지시로 OpenAI.fm에서 생성했다. AI 합성 음성이다. 여섯 원본을 직접 들어 어휘를 대조했다. 음악과 영상은 포함하지 않는다. 이어 듣기 파일은 1→2와 2→3의 공백을 1.5초씩으로 줄였고 나머지 세 간격은 그대로다.

| 대사 | 시작(초) | 실측 길이(초) | 끝(초) | MP3에서 사용한 구간(초) |
|---|---:|---:|---:|---|
| [n1](onyx/n1.wav) | 1.288 | 2.520 | 3.808 | 승인한 A 시안 그대로 |
| [n2](onyx/n2.wav) | 13.637 | 2.590 | 16.227 | 0.205~2.795 |
| [n3](onyx/n3.wav) | 24.905 | 2.440 | 27.345 | 0.040~2.480 |
| [n4](onyx/n4.wav) | 28.311 | 3.720 | 32.031 | 0.470~4.190 |
| [n5](onyx/n5.wav) | 33.474 | 1.640 | 35.114 | 0.300~1.940 |
| [n6](onyx/n6.wav) | 36.500 | 1.320 | 37.820 | 0.360~1.680 |

2~6번은 원음의 발화 속도와 음높이를 유지하고 가장자리만 8ms 진입, 22ms 감쇠로 정리했다. 100ms 구간 중 발화 에너지가 높은 부분의 RMS를 1번에 맞췄다. 모든 줄은 D의 기본 시각에 시작하고 뒤에 0.375초의 자막 여운을 더해도 다음 줄과 겹치지 않는다. D2의 두 편집 시간표에서 여섯 줄의 원문과 ID를 확인했다. D1의 역할은 음성 납품까지이며 영상과 음악의 혼합은 D2에서 한다.

제작 페이지는 Onyx를 처음 선택한다. **A안 듣기**로 두 파일을 재생하고 각 줄의 **WAV**로 개별 파일을 받는다. 이 기능은 별도 API 호출 없이 동작한다. 새 합성용 Cedar와 Ash는 선택한 Onyx와 별개다.

오프라인 재현이 필요할 때만 이 폴더에서 `npm install --prefix ./node_modules/audio-tools --ignore-scripts --no-save --package-lock=false mpg123-decoder@1.0.3` 후 `node onyx/prepare.mjs`를 실행한다. [2~6번 원본](onyx/source/)과 승인한 1번 WAV를 사용한다. 재실행 시 ZIP은 제외하고 WAV와 JSON이 갱신된다.

## 첫 대사 음색 시안

[A → B → C 이어 듣기](auditions/SECOND-MAN-ABC.wav) · 9.16초 · 영어 독백은 OpenAI로 생성한 AI 음성이다.

2026-12-20 [OpenAI.fm](https://www.openai.fm/)의 실제 웹 화면에서 같은 대사와 지시로 목소리만 바꾸고 각 MP3를 내려받았다. [OpenAI의 데모 소개](https://developers.openai.com/showcase/openai-fm)에 적힌 모델은 GPT-4o mini TTS다.

| 시안 | 원본 MP3 | 인상 | 비교본의 원본 발췌 구간(초) |
|---|---|---|---|
| [A · Onyx](auditions/A-onyx.wav) | [3.048초](auditions/onyx.mp3) | 낮고 건조하다. 감정을 거의 싣지 않는다. | 0.34~1.45, 2.00~끝 |
| [B · Cedar](auditions/B-cedar.wav) | [2.904초](auditions/cedar.mp3) | 단어가 또렷하고 상대적으로 밝다. | 0.01~1.15, 1.49~2.66 |
| [C · Ash](auditions/C-ash.wav) | [3.312초](auditions/ash.mp3) | 목이 갈라지는 질감과 피로가 들린다. | 0.05~1.39, 1.72~2.89 |

비교본은 mpg123-decoder 1.0.3으로 디코딩했다. 두 구간을 각각 0초와 1.35초에 놓고 경계에 8ms 진입과 15ms 감쇠를 적용했다. 전체 길이 2.520초, 전체 RMS −23 dBFS, 24 kHz 16비트 모노다. 피치, 속도, 필터는 건드리지 않았다. A·B·C 사이에 0.8초를 비웠다. B와 C는 음성 묶음에서 제외했다.

OpenAI.fm에 사용한 영어 연기 지시와 대사는 다음과 같다.

```text
Voice: A middle-aged male space laborer. Deep chest register, dry and gravelly with a worn, slightly raspy edge. Plain American English.

Tone: Bleak, matter-of-fact, exhausted past the point of fear. Emotionally numb. He is talking to himself, close to a clean, dry microphone. No radio filter.

Delivery: Low and restrained, a narrow pitch range, economical breaths, clear consonants, almost no emphasis. No dramatic build, no announcer cadence, no whisper or exaggerated growl. End quietly.

Pacing: Two clipped thoughts separated by one short beat. Pronounce 11 as eleven. About 2.4 seconds in total.

Apollo 11. First Man.
```

## 실행과 선택 사항인 API 설정

1. 서버가 꺼져 있으면 Windows에서 `start.cmd`를 두 번 클릭한다. 또는 프로젝트 루트에서 `node src/opening/voice/server.mjs`를 실행한다. 이 PC의 Node 24.19 내장 WebSocket과 Windows PowerShell 5.1을 쓴다. 별도 설치는 필요 없다.
2. API로 합성할 때는 [프로젝트 키](https://platform.openai.com/api-keys)와 [API 사용 가능 잔액](https://platform.openai.com/settings/organization/billing/overview)을 확인한다. 환경변수, 승인한 음성 폴더의 `.env.local`, Windows 저장소 순으로 읽는다. 앞선 두 곳에 설정한 경우 3번을 건너뛴다. `.env.local`은 로컬 전용이므로 폴더를 공유하거나 압축할 때 반드시 제외한다. [공식 시작 안내](https://developers.openai.com/api/docs/quickstart)
3. 제작 페이지에서 **Windows에 키 설정**을 누른다. 별도 Windows 창에 키를 한 번 입력하고 저장한다. 창이 열리지 않으면 이 폴더에서 `powershell.exe -NoProfile -STA -File .\setup.ps1`을 실행하고 제작 페이지를 새로고침한다. 키를 채팅, 명령줄, 소스, 브라우저에 붙여 넣지 않는다.
4. **API 키 설정됨**은 저장 여부만 나타낸다. 이 버튼의 **모델 조회**로 모델 목록 읽기 권한을 확인할 수 있다. 실제 합성 권한과 음색은 한 줄을 생성해 확인한다. API 요청은 자동으로 재시도하지 않는다.

[OpenAI 키 관리 권고](https://help.openai.com/en/articles/5112595-best-practices-for-api-key-safety)에 따라 키는 서버에서만 사용한다. 프로세스에 `OPENAI_API_KEY`가 있으면 우선한다. 그 외에는 Windows에서 [DPAPI](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.security/convertfrom-securestring?view=powershell-5.1)로 암호화한 이 도구 전용 값만 읽는다. 저장 위치는 `HKCU\Software\SecondMan\OpeningVoice`의 `Key`다. 같은 Windows 사용자 권한으로 실행되는 다른 프로그램에 대한 격리는 제공하지 않는다. 키 교체는 같은 설정 창에서 한다. 사용을 끝낼 때는 OpenAI 프로젝트에서 키를 폐기하고 필요하면 레지스트리 편집기에서 해당 값만 지운다.

서버는 127.0.0.1에만 바인딩한다. 같은 출처의 JSON 요청으로 준비한 대사 ID, 목소리와 속도만 선택할 수 있다. 키와 녹음은 서로 분리된다. 생성에는 영문 한 줄과 연기 지시만 OpenAI로 보낸다. 새로고침 후에도 같은 브라우저의 IndexedDB에 테이크와 선택 상태가 남는다. 브라우저 데이터 삭제에 대비해 사용할 녹음은 파일로 내보낸다.

## 첫 녹음과 편집 인계

- 요청한 톤은 거칠고 낮은 중년 남성의 영어 독백이다. 오랫동안 일해 지친 우주 노동자가 혼자 짧게 생각한다. 공포를 연기하거나 예고편처럼 강조하지 않는다.
- **음성 생성** 후 재생해 원문과 발음을 대조한다. **다시 생성**은 새 테이크를 추가한다. **남은 대사 생성**은 한 번도 녹음되지 않은 줄만 차례로 요청한다. 오류가 나면 멈춘다. 대본 불일치나 시간 초과로 제외된 대사는 개별적으로 다시 생성하거나 다른 테이크를 선택한다.
- 대본 검사는 API가 보낸 발화 기록과 원문을 비교한다. 대소문자, 문장부호, 아포스트로피와 11의 영어 표기는 정규화한다. 발화 기록은 별도 음성 인식 결과가 아니다. 단어 누락, 발음, 감정과 음색 일관성은 직접 들어 확인한다.
- **WAV**는 선택한 테이크 전체를 `n1.wav`~`n6.wav`로 받는다. 24 kHz 모노 16비트 PCM 원본을 자르거나 후처리하지 않는다. **음성 묶음 내보내기**는 완료된 대사만 `SECOND-MAN.voices.json`에 넣는다. 형식은 `second-man.voices.v1`이고 각 클립은 `id`, `en`, `data`만 가진다. `data`는 접두어 없는 base64 WAV다.
- D 편집기의 **음성 묶음 열기** 또는 D2 믹서에서 가져온다. 제작 페이지와 별도로 최종 게임과 영상의 음성 안내 또는 크레딧에도 **영어 독백은 OpenAI로 생성한 AI 음성입니다.**라고 표시한다. [OpenAI 음성 안내](https://developers.openai.com/api/docs/guides/text-to-speech)

## 편집 시간표

서버 시작 때 D 편집기의 기본 프로젝트를 확인한다. 47.05초, 1280×720, 24fps, 바흐 Air 5초 진입본이다. 원문은 V23 대본에서만 취한다. 편집 중 시각을 바꾸면 D에서 내보낸 `SECOND-MAN-opening.json`을 **시간표 불러오기**로 적용한다. 가져온 시각은 현재 탭에만 적용되며 원문과 대사 ID가 다르면 거부한다. 자막 위치와 영상은 D에서 관리한다.

| ID | 시작(초) | 목표 길이(초) | 다음 대사 또는 영상 끝까지(초) |
|---|---:|---:|---:|
| n1 | 1.288 | 2.520 | 12.349 |
| n2 | 13.637 | 1.680 | 11.268 |
| n3 | 24.905 | 1.836 | 3.406 |
| n4 | 28.311 | 3.164 | 5.163 |
| n5 | 33.474 | 1.220 | 3.026 |
| n6 | 36.500 | 0.920 | 10.550 |

목표를 넘으면 차이를 표시한다. 다음 대사 시작 또는 영상 끝을 넘거나 발화 기록이 원문과 다르면 묶음에서 뺀다. D에서 자막 여운 0.375초까지 확보하려면 3번 독백을 3.031초 안에 마치는 편이 좋다. 3번과 5번의 쉼표에서는 문장을 끝맺지 않는다.

## 참고와 검증

- [NASA 착륙 교신 기록](https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.landing.html)의 102:45:40~47에서 짧은 보고가 연이어 나온다. [첫걸음 기록](https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11.step.html)의 109:24:12와 109:24:23 사이에는 긴 정지가 있다. 발화 리듬과 줄 사이 여백을 참고했다. 기록의 음원은 청취하거나 사용하지 않았고 실제 인물의 음색을 모사하지 않는다.
- [OpenAI 음성 가이드](https://developers.openai.com/api/docs/guides/text-to-speech)와 [Realtime 대화 문서](https://developers.openai.com/api/docs/guides/realtime-conversations)에 따라 `gpt-realtime-2.1-mini`를 사용한다. [WebSocket](https://developers.openai.com/api/docs/guides/voice-websockets?voice-api=realtime)으로 대사마다 독립된 세션을 열고 `response.done`의 완료 상태, 음성 조각, 발화 기록을 확인한다. [지원 종료 일정](https://developers.openai.com/api/docs/deprecations)에 따라 기존 Speech 모델을 쓰지 않는다.
- 화면 글꼴은 D 편집기 내장 Pretendard를 읽고 [원본 라이선스](http://127.0.0.1:49179/font-license)를 함께 제공한다. 원본이 없으면 시스템 글꼴과 위 시간표를 사용한다.
- 프로젝트 루트에서 `node --test --test-isolation=none src/opening/voice/voice.test.mjs`로 오프라인 검증한다. 모의 이벤트, 실패와 취소, WAV 구조, 대본과 길이, 부분 묶음, 로컬 API를 검사한다. 테스트는 실제 키를 읽거나 OpenAI에 연결하지 않는다.
- 2026-12-20 모의 검증에서 여섯 테스트를 통과했다. 별도 포트의 브라우저 시험에서 테스트 신호를 재생하고 테이크 선택 복원을 확인했다. D2의 가져오기 함수로 6줄과 4줄 묶음을 읽었다. Windows 입력창 구성과 시험 문자열의 암호화·복원을 확인했다. 실제 키 등록과 모델 조회에 성공했다. Realtime 합성은 잔액 부족으로 중단됐다. 위 세 시안은 OpenAI.fm에서 생성해 원본과 비교본을 모두 청취했다.
- 승인을 받은 뒤 API를 사용할 때는 프로젝트 루트에서 `node src/opening/voice/render.mjs n1 ash`처럼 대사 ID와 지원 음색을 지정할 수 있다. `takes/`에 결과와 검수 기록을 남기며 이미 검수를 통과한 줄은 요청하지 않는다. Onyx는 현재 이 도구의 Realtime 선택지에 없다.
