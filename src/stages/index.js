import { buildAmerican } from './american.js';
import { buildKorean } from './korean.js';
import { buildJapanese } from './japanese.js';

/** Stage list for the menu. `build()` creates a fresh house (meshes + collision + waypoints). */
export const STAGES = [
  { id: 'american', name: '미국 2층 주택', emoji: '🏡', blurb: '넓은 2층집. 계단은 기어서 오르고 엉덩이로 내려오기!', course: ['냉장고', '2층 아기침대', '2층 욕조 오리', '놀이방 곰인형', '거실 소파'], build: buildAmerican },
  { id: 'korean', name: '한국 아파트', emoji: '🏢', blurb: '로봇청소기를 피해 발코니까지. 현관 신발 조심!', course: ['주방 냉장고', '아기방 미끄럼틀', '안방 침대', '발코니 빨래건조대', '거실 소파'], build: buildKorean },
  { id: 'japanese', name: '일본 전통 가옥', emoji: '🏯', blurb: '다다미방을 가로질러 반들반들 미끄러운 엔가와로!', course: ['히노키 욕조', '엔가와 복고양이', '엔가와 끝 다루마', '도코노마 분재', '좌식 소파'], build: buildJapanese },
];
