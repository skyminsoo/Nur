# 캐릭터 모델 넣는 곳 (GLB)

이미지→3D(Meshy·Tripo 등)로 만든 **리깅된 GLB**를 아래 이름 그대로 이 폴더에 넣으면 게임이 자동으로 불러옵니다.
파일이 없으면 기존(코드로 만든) 캐릭터가 대신 나옵니다.

| 파일명 | 레퍼런스 이미지 | 쓰이는 곳 |
|---|---|---|
| man_thobe.glb | 01_man_thobe | 남자 평상복(쿠피), 메디나 군중 |
| man_ihram.glb | 02_man_ihram | 남자 이흐람, 메카·미나·아라파트 군중 |
| man_thobe_pocket.glb | 03_man_thobe_pocket | 메디나 군중 바리에이션 |
| man_shemagh.glb | 06_man_shemagh | 머리: 슈마그 선택 시 |
| man_glasses.glb | 07_man_glasses | 안경 선택 시 |
| woman_white.glb | 04_woman_white | 히잡 흰색 |
| woman_black.glb | 05_woman_black | 히잡 검정 |
| woman_beige.glb | 08_woman_beige | 히잡 베이지 |
| woman_navy.glb | 09_woman_navy | 히잡 남색 (없으면 흰 히잡) |
| man_ihram_covered.glb | (두 어깨 덮은 이흐람, 맨머리) | 타와프 외 이흐람 시간(사이·미나·아라파트 등). 없으면 man_thobe_nc |
| man_thobe_nc.glb | (자동 생성) 모자 없는 토브 | man_ihram_covered 대체용 |
| cleaner.glb | (청소 도우미 유니폼) | 없으면 man_thobe_pocket 모델 사용 |

- 크기·위치·방향은 자동으로 맞춥니다(키 약 1.8m 기준). 정면이 +Z(기본값)이면 됩니다.
- 뼈 이름은 Mixamo/Meshy/Tripo 방식(Hips, Spine, LeftArm, LeftForeArm, LeftUpLeg, LeftLeg …)을 자동 인식합니다.
- 기도 자세·걷기·돌 줍기는 게임이 뼈를 직접 움직여 만듭니다(애니메이션 파일 불필요).
- 권장: 폴리곤 1만~2만, 텍스처 2048 이하. 군중은 게임이 자동으로 단순화합니다.

## 최적화
- 원본(파일당 20~30MB, 4096 PNG 텍스처) → 1024 JPEG로 줄여 파일당 약 1~1.7MB.
- `*_lod.glb`: 군중용 저폴리(1,500삼각형) 버전. 새 모델을 추가할 때도 같이 만들면 좋습니다(없으면 게임이 자동 단순화).
