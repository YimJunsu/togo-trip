/**
 * 테스트 모드. 로컬에서 여러 사람 역할을 오가며 «방 만들기 → 초대 → 지출 → 정산»을
 * 혼자 끝까지 밟아 보기 위한 장치다. 화면 아래 바에서 seed 계정을 바로 갈아탄다.
 *
 * **mock 데이터 소스에서만 켜진다.** mock 세션은 서명 없는 userId 쿠키라 계정을
 * 갈아타는 게 쿠키 한 줄이지만, Supabase에서는 남의 계정으로 들어가는 뒷문이 된다.
 * 그래서 두 조건을 모두 요구한다 — 운영(.env.local이 supabase)에서 TEST_MODE를
 * 실수로 켜도 아무것도 열리지 않는다.
 */
export const isTestMode =
  process.env.NEXT_PUBLIC_DATA_SOURCE !== 'supabase' &&
  process.env.NEXT_PUBLIC_TEST_MODE === '1'
