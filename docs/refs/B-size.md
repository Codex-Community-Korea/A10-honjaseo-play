# B · 500MB와 조명 베이킹

**사용자 제한은 전체 500MB다.** 여기서는 1MB를 1,000,000바이트로 잡았다. 5분 영상 포함 여부와 압축 전후 기준이 정해지지 않아 영상까지 더한 압축 전 크기를 우선 확인한다. 아래 배분은 검토용이다.

## 2026-12-20 측정

| 항목 | 크기 | 범위 |
|---|---:|---|
| 작업 폴더 | 약 403.32MB | .git 제외, 다른 세션 작업에 따라 변동 |
| 오프닝 믹싱 중간 출력 | 268.79MB | MP4 8개 185.58MB, WAV 9개 73.99MB, 편집 데이터 등 |
| 개발 의존성 폴더와 검토 폴더 | 81.92MB와 21.86MB | 이 안에 별도 영상도 있다 |
| 나머지 파일 합계 | 약 30.75MB | 편집기, 검토 이미지, 루트 dist 1.70MB 등도 포함한 참고치 |
| [B 단독 시안](../../src/world/route.html) | 1.130MB | 변경 전 2.051MB. 전체 작업 폴더에 이미 포함된 한 파일 |

루트 dist는 A의 선실·장비 검수본이다. 통합 완성본 크기는 아직 미정이다. 배포용 폴더는 실행에 쓰이는 파일과 선택한 영상만 담도록 별도로 구성한다. 편집본, 개발 의존성과 .review는 작업 폴더에 보존한다. 소스 제출이 필요하면 재생성에 쓰는 소스와 잠금 파일 등도 별도로 포함해 합산한다. 압축본을 보낼 때는 ZIP 크기와 압축 해제 후 크기를 각각 잰다.

**영상 포함 시 제안**　게임과 제출 소스 150MB, 5분 영상 310MB, 여유 40MB. [YouTube SDR 권장 비트레이트](https://support.google.com/youtube/answer/1722171?hl=en)의 1080p 24~30fps 기준 8Mbps를 산정 예로 썼다. 여기에 음성·음악 합계 128kbps를 가정하면 300초 × 8.128Mbps ÷ 8 = 304.8MB다. 컨테이너를 더하기 전의 추정치다. 60fps에서 같은 표의 12Mbps를 쓰면 오디오 포함 454.8MB로 올라간다. 실제 제출 파일은 출력 후 확인한다. 게임 재생용 오프닝과 제출 영상에 각각 같은 장면이 있으면 두 파일 모두 센다.

## 실험과 근거

- [Jensen의 원 논문](https://graphics.stanford.edu/~henrik/papers/ewr7/egwr96.pdf)은 광원에서 내보낸 광자를 기록해 렌더링 때 이용한다. 저장 용량은 최종적으로 남기는 텍스처의 수·크기·포맷에 따라 달라진다. [Unity의 베이크와 실시간 조명 비교](https://docs.unity3d.com/6000.0/Documentation/Manual/LightMode-Baked.html)와 [Afterlight 제작기](https://developers.openai.com/blog/building-afterlight-with-astra/)처럼 고정면 계산과 움직이는 그림자를 분리할 수 있다. 현재 B에는 별도 포톤 매퍼를 추가하지 않았다.
- [Three.js PMREM](https://threejs.org/docs/pages/PMREMGenerator.html)은 표면 거칠기별로 다른 반사를 미리 저장한다. 선실과 월면에서 각각 한 장씩 쓰고 전력, 동료, 문, 태양 그림자는 실시간으로 유지한다. 이 두 장은 간접광 라이트맵과 용도가 다르다. 향후 고정면 간접광이 필요할 때만 512² 아틀라스부터 비교한다. 예컨대 RGBA8 2048² 한 장은 밉맵과 압축을 빼고 16MiB다. 같은 지도를 임무별로 복제하지 않는다.
- [압축](../../src/world/review/pack.cjs)에서 G, R−G, B−G를 모아 gzip으로 저장한다. [복원](../../src/world/route/unpack.mjs)은 [DecompressionStream](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream)으로 읽을 때 한 번 처리한다. 지원하지 않으면 빈 장면에서 반사맵을 다시 만든다. 원래 구운 RGB 두 장 합계 838,656바이트가 147,155바이트가 됐다. HTML에 포함되는 Base64는 1,118,208 → 196,212바이트다. 배포본에 원본 RGB는 따로 필요 없다.
- 전체 HTML은 2,051,347 → 1,129,857바이트로 44.92% 줄었다. ZIP은 454,065바이트이며 압축을 푼 HTML이 일치했다. 45개 테스트를 통과했다. 기존에 양자화된 RGB 데이터 기준으로 무손실이다. 오프라인 Chrome 1920×1080에서 정면, 측면, 엔진 근접, 귀환 계단 네 화면을 이전 캡처와 비교해 바뀐 RGBA 채널이 0개였다. 디스크·전송 크기만 줄였다. GPU 메모리나 프레임 속도 개선을 의미하지 않는다.
- [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html)는 GPU 압축 포맷을 쓸 때 별도 변환기가 필요하다. 현재 두 장은 작아서 추가하지 않았다. 추후 실사 이미지가 늘면 GPU 사용량과 디코더 포함 배포 크기를 함께 비교한다.

## 재현

저장소 루트에서 실행한다. [측정기](../../src/world/review/budget.cjs)는 기본 모드에서 작업 폴더를 집계한다. `--package` 모드는 지정한 파일·폴더 아래 숨김 파일과 중간 출력도 포함한다. 500,000,000바이트를 초과하면 종료 코드 1을 반환한다. 예시의 HTML은 B 시안만 검사한다. 통합본과 영상 파일을 공백으로 구분해 함께 넘겨도 된다.

```sh
node src/world/review/build.cjs --route
node src/world/review/budget.cjs
node src/world/review/budget.cjs --package src/world/route.html
node --test src/world/review/pack.test.mjs src/world/route/layout.test.mjs src/world/review/flight.test.mjs src/missions/mission.test.mjs src/ship/ship.test.mjs
```
