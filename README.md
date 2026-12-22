# define:LECTURE — 송창기 기록관리 AI 특강·세미나

- 슬러그: `archive-ai-conf-oy26`
- 라이브: https://changgi.github.io/archive-ai-conf-oy26/
- 제작: OY CONF EDITORIAL KIT (`deliverables/oy-conf-editorial-kit/`) — `oliveyoung.tech/conf/2026/` define:OMNI 디자인 문법(딥다크 + 라임 `#7BDC43` 원근 그리드 · 뷰파인더 브래킷 · 3트랙 타임테이블 · 플로어 플랜)을 데이터로 재현한 정적 사이트
- 수정 방법: `site.config.json`(또는 `config.js`의 `window.OY_CONF_SITE`)을 고치고 `scripts/build.py`로 다시 빌드합니다.
- 파일: `index.html` · `config.js` · `oy-conf.css` · `oy-conf.js` · `favicon.svg` · `og.png`

## 다시 빌드
```
python3 deliverables/oy-conf-editorial-kit/scripts/build.py <site.config.json> <이 폴더> --base-url https://changgi.github.io/archive-ai-conf-oy26/
```
