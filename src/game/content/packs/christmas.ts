// Christmas pack "Đường Đến Bết-lê-hem" as plain data (system design 8.4). Assets live in public/packs/giang-sinh/.
import { GamePack, TileDef, TileType } from '../../types';

const PACK_ASSETS = '/packs/giang-sinh/';
const AVATAR_ASSETS = PACK_ASSETS + 'avatars/';

// Zones (GDD 8.4) with tile names per kind, used in turn so long boards repeat names.
const ZONES = [
  {
    id: 'nazareth', name: 'Na-xa-rét & Ga-li-lê', color: '#3f7d4e',
    names: {
      point: ['Làng Na-xa-rét', 'Cánh đồng lúa', 'Bờ hồ Ga-li-lê', 'Vườn ô-liu', 'Xưởng mộc'],
      chance: ['Tin từ thiên sứ', 'Ngõ làng', 'Chợ làng', 'Cổng làng'],
      challenge: ['Chuẩn bị lên đường', 'Hành trang'],
      room: ['Sân nhà hội'],
      rest: ['Giếng nước', 'Bóng cây vả'],
    },
  },
  {
    id: 'desert', name: 'Đường sa mạc', color: '#c9a05a',
    names: {
      point: ['Bước chân đầu tiên', 'Ốc đảo', 'Đồi cát', 'Đoàn lạc đà', 'Trạm dừng chân', 'Bóng chà là'],
      chance: ['Giữa sa mạc', 'Ngã ba', 'Gió cát'],
      challenge: ['Đêm trên đường', 'Vượt đèo', 'Suối cạn'],
      room: ['Lửa trại chung'],
      rest: ['Nghỉ dưới trăng', 'Lều vải'],
    },
  },
  {
    id: 'jerusalem', name: 'Giê-ru-sa-lem & Giu-đê', color: '#8e3b46',
    names: {
      point: ['Cổng thành', 'Chợ đông đúc', 'Tường thành', 'Phố cổ', 'Sân đền thờ'],
      chance: ['Giê-ru-sa-lem', 'Cung vua Hê-rốt', 'Ngõ hẹp', 'Quán trọ'],
      challenge: ['Đền thờ', 'Thầy thông giáo', 'Hỏi đường'],
      room: ['Quảng trường'],
      rest: ['Nghỉ chân đêm', 'Mái hiên'],
    },
  },
  {
    id: 'bethlehem', name: 'Bết-lê-hem', color: '#e8b73a',
    names: {
      point: ['Con đường đá', 'Đồi Bết-lê-hem', 'Bầy chiên', 'Ánh sao', 'Đồng lúa mạch'],
      chance: ['Ngoại ô Bết-lê-hem', 'Lối mòn', 'Nhà trọ'],
      challenge: ['Tin lành cho kẻ chăn chiên', 'Canh thức ban đêm'],
      room: ['Lửa trại kẻ chăn chiên'],
      rest: ['Đồng cỏ chăn chiên', 'Chuồng chiên'],
    },
  },
];

const CODES: Record<string, TileType> = { S: 'start', C: 'chance', X: 'challenge', R: 'room', N: 'rest', G: 'gate', F: 'finish' };
const FIXED_NAMES: Partial<Record<TileType, string>> = { start: 'Na-xa-rét', gate: 'Ngôi sao dừng lại', finish: 'Máng cỏ' };

/** One pattern per zone: S start, 1-3 point tile (+stars), C chance, X challenge, R room event, N rest, G gate, F finish. */
function board(zonePatterns: string[]): TileDef[] {
  return zonePatterns.flatMap((pattern, zoneIndex) => {
    const zone = ZONES[zoneIndex];
    const used: Record<string, number> = {};
    const nameFor = (type: keyof typeof zone.names) => {
      const list = zone.names[type];
      used[type] = (used[type] ?? 0) + 1;
      return list[(used[type] - 1) % list.length];
    };
    return [...pattern].map((code): TileDef => {
      if (code >= '1' && code <= '3') return { type: 'point', name: nameFor('point'), value: Number(code), zone: zone.id };
      const type = CODES[code];
      if (!type) throw new Error(`Unknown tile code: ${code}`);
      if (type === 'rest') return { type, name: nameFor('rest'), value: 1, zone: zone.id };
      const fixed = FIXED_NAMES[type];
      return { type, name: fixed ?? nameFor(type as keyof typeof zone.names), zone: zone.id };
    });
  });
}

export const CHRISTMAS_PACK: GamePack = {
  schemaVersion: 1,
  id: 'giang-sinh-2026',
  name: 'Đường Đến Bết-lê-hem',
  description: 'Hành trình của các đoàn về Bết-lê-hem để tìm thấy con trẻ nằm trong máng cỏ.',
  defaultTheme: 'christmas',
  themeSwitch: null,
  heroArt: { christmas: PACK_ASSETS + 'hero-dark.png' },
  boardScene: PACK_ASSETS + 'board-scene.png',
  boardPattern: { christmas: PACK_ASSETS + 'pattern-stars-dark.png' },
  start: { label: 'Na-xa-rét' },
  finish: { label: 'Bết-lê-hem', icon: PACK_ASSETS + 'finish-stable.png' },
  leadGlyph: null,
  labels: { team: 'Đoàn', points: 'Ngôi sao', chance: 'Cơ hội', challenge: 'Thử thách', roomEvent: 'Cả phòng' },
  cards: { chanceTitle: 'Cơ hội', challengeTitle: 'Thử thách' },
  zones: ZONES.map(({ id, name, color }) => ({ id, name, color })),
  // Layouts: documents/proposals/board-36-60.md (48 follows GDD 5.2).
  boards: {
    36: board(['S1CX1NRC2', '1CX2NRC2X', '2CX2RNC3X', '2CNRXC3GF']),
    48: board(['S1C1XN2CR1XC', '1C2NX2CR1NXC', '2CNX2RC3NX2C', '2CX3NR2CX3GF']),
    60: board(['S1C1XN1CR2CX1NC', '1C2XN1CR2X2NCX2', 'C2NX2CR3CX2NCX2', '2CX3NR2C3NXC3GF']),
  },
  // GDD 8.5
  chanceCards: [
    { id: 'star-light', title: 'Ánh sao chỉ lối', description: 'Ánh sao soi đường cho đoàn. Tiến 3 ô.', effects: [{ type: 'move', steps: 3 }] },
    { id: 'desert-wind', title: 'Gió ngược sa mạc', description: 'Cát bay mù mịt, đoàn đi chậm lại. Lùi 3 ô.', effects: [{ type: 'move', steps: -3 }] },
    { id: 'inn-full', title: 'Nhà trọ hết chỗ', description: 'Phải nghỉ ngoài trời một đêm. Mất lượt kế tiếp.', effects: [{ type: 'skipTurn' }] },
    { id: 'angel-news', title: 'Thiên sứ báo tin', description: 'Tin lành đến bất ngờ. Thêm 1 lượt.', effects: [{ type: 'extraTurn' }] },
    { id: 'magi-gift', title: 'Lễ vật của thầy bác sĩ', description: 'Đoàn nhận được món quà quý. +3 ngôi sao.', effects: [{ type: 'addPoints', points: 3 }] },
    { id: 'shepherds-hurry', title: 'Kẻ chăn chiên vội vàng', description: 'Họ vội vàng đi tìm con trẻ. Tiến 2 ô và +1 ngôi sao.', effects: [{ type: 'move', steps: 2 }, { type: 'addPoints', points: 1 }] },
    { id: 'herod', title: 'Hê-rốt gây rối', description: 'Con đường trở nên nguy hiểm. Lùi 2 ô.', effects: [{ type: 'move', steps: -2 }] },
    { id: 'simeon-wait', title: 'Si-mê-ôn kiên nhẫn chờ đợi', description: 'Chờ đợi không uổng phí. +2 ngôi sao.', effects: [{ type: 'addPoints', points: 2 }] },
    { id: 'crowd', title: 'Đoàn người đông đúc', description: 'Chen chúc giữa đám đông. Đổi chỗ với đoàn đứng ngay phía trước (đang dẫn đầu thì +2 ngôi sao).', effects: [{ type: 'swapPosition' }] },
    { id: 'joseph-dream', title: 'Giấc mơ của Giô-sép', description: 'Được báo trước để tránh nguy hiểm. Chặn hiệu ứng xấu kế tiếp (một lần).', effects: [{ type: 'shield' }] },
    { id: 'shortcut', title: 'Đường tắt qua đồng cỏ', description: 'Một lối đi gần hơn. Tiến 2 ô.', effects: [{ type: 'move', steps: 2 }] },
    { id: 'second-chance', title: 'Cơ hội thứ hai', description: 'Thêm một câu hỏi thử vận may: đúng thì tiến 2 ô.', effects: [{ type: 'askBonusQuestion', rewardSteps: 2 }] },
    { id: 'dark-night', title: 'Đêm tối gấp rút', description: 'Thời gian không còn nhiều cho chặng tới. Câu tiếp theo chỉ còn một nửa thời gian.', effects: [{ type: 'timePenalty' }] },
    { id: 'scribe', title: 'Chất vấn từ thầy thông giáo', description: 'Gặp câu hỏi hóc búa trên đường. Lượt tiếp theo bắt buộc chọn Khó.', effects: [{ type: 'forceDifficulty', difficulty: 'hard' }] },
  ],
  // GDD 8.6. variableMax: the host picks the reward (0..variableMax) when judging.
  challenges: [
    { id: 'mime', title: 'Diễn không lời', kind: 'Diễn', instruction: 'Một người diễn một cảnh (thiên sứ báo tin cho kẻ chăn chiên), đoàn đoán.', passCriterion: 'Đoàn nói đúng tên cảnh trước khi hết giờ.', durationSec: 60, rewardText: 'Tiến 2 ô', rewardType: 'move', rewardValue: 2 },
    { id: 'draw', title: 'Vẽ đoán', kind: 'Vẽ', instruction: 'Vẽ ngôi sao, máng cỏ, lạc đà..., đoàn đoán.', passCriterion: 'Đoàn đoán đúng vật trước khi hết giờ.', durationSec: 60, rewardText: 'Tiến 2 ô', rewardType: 'move', rewardValue: 2 },
    { id: 'nativity-pose', title: 'Tạo hình máng cỏ', kind: 'Tạo dáng', instruction: 'Cả đoàn tạo dáng một cảnh Giáng Sinh; host hỏi cả phòng giơ tay.', passCriterion: 'Quá nửa phòng giơ tay.', durationSec: 30, rewardText: '+3 ngôi sao', rewardType: 'points', rewardValue: 3 },
    { id: 'slogan', title: 'Hô khẩu hiệu', kind: 'Khẩu hiệu', instruction: 'Cả đoàn hô khẩu hiệu của mình.', passCriterion: 'Cả đoàn hô đồng thanh, đủ to, không vấp.', durationSec: 20, rewardText: '+2 ngôi sao', rewardType: 'points', rewardValue: 2 },
    { id: 'sing', title: 'Hát một câu', kind: 'Hát', instruction: 'Cả đoàn hát một câu thánh ca Giáng Sinh.', passCriterion: 'Hát trọn một câu, cả đoàn cùng hát.', durationSec: 30, rewardText: '+2 ngôi sao', rewardType: 'points', rewardValue: 2 },
    { id: 'read-chain', title: 'Đọc nối tiếp', kind: 'Đọc', instruction: 'Mỗi người đọc một từ để hoàn thành một câu Kinh Thánh hiện trên màn hình.', passCriterion: 'Đọc hết câu không đứt trong thời gian.', durationSec: 30, rewardText: 'Tiến 2 ô', rewardType: 'move', rewardValue: 2 },
    { id: 'order-events', title: 'Sắp xếp sự kiện', kind: 'Trí nhớ', instruction: 'Host đọc 4 sự kiện, đoàn xếp đúng thứ tự.', passCriterion: 'Đúng cả 4 vị trí.', durationSec: 40, rewardText: 'Tiến 2 ô', rewardType: 'move', rewardValue: 2 },
    { id: 'guess-character', title: 'Đoán nhân vật', kind: 'Đoán', instruction: 'Host đọc 3 gợi ý, càng ít gợi ý càng nhiều thưởng.', passCriterion: 'Đoán đúng sau gợi ý 1 / 2 / 3.', durationSec: 45, rewardText: '+3 / +2 / +1 ngôi sao', rewardType: 'points', rewardValue: 3, variableMax: 3 },
    { id: 'name-fast', title: 'Kể tên nhanh', kind: 'Trí nhớ', instruction: 'Kể tên nhân vật trong tích Giáng Sinh.', passCriterion: 'Mỗi 2 tên đúng, không trùng.', durationSec: 30, rewardText: 'Tiến 1 ô mỗi 2 tên (tối đa 2 ô)', rewardType: 'move', rewardValue: 2, variableMax: 2 },
    { id: 'story', title: 'Kể chuyện 30 giây', kind: 'Kể', instruction: 'Một người kể lại câu chuyện, đội khác ra một từ cấm.', passCriterion: 'Kể đủ 30 giây, không nói từ cấm.', durationSec: 30, rewardText: '+3 ngôi sao', rewardType: 'points', rewardValue: 3 },
  ],
  // GDD 8.7
  roomEvents: [
    { id: 'countdown', title: 'Đếm ngược đêm thánh', description: 'Cả phòng đứng dậy, đếm ngược từ 10 đồng thanh.', mode: 'coop', rewardAllPoints: 1, rewardTriggerPoints: 2 },
    { id: 'choir', title: 'Hợp xướng thiên sứ', description: 'Cả phòng cùng hát một câu thánh ca quen thuộc.', mode: 'coop', rewardAllPoints: 1 },
    { id: 'room-quiz', title: 'Câu hỏi toàn phòng', description: 'Mọi đoàn trả lời cùng một câu nhanh bằng điện thoại. Mọi đoàn đúng đều được thưởng.', mode: 'quiz', rewardCorrectPoints: 2 },
  ],
  teamPresets: [
    { name: 'Đoàn Chăn Chiên', tokenKey: 'shepherd' },
    { name: 'Đoàn Bác Sĩ', tokenKey: 'magi' },
    { name: 'Đoàn Thiên Sứ', tokenKey: 'angel' },
    { name: 'Đoàn Lữ Hành', tokenKey: 'travelers' },
    { name: 'Đoàn Si-mê-ôn', tokenKey: 'simeon' },
    { name: 'Đoàn An-ne', tokenKey: 'anna' },
  ],
  // Pack characters first (they back the presets), then the wider Bible set.
  avatarLibrary: [
    { key: 'shepherd', name: 'Kẻ chăn chiên', src: AVATAR_ASSETS + 'shepherd.png' },
    { key: 'magi', name: 'Thầy bác sĩ', src: AVATAR_ASSETS + 'magi.png' },
    { key: 'angel', name: 'Thiên sứ', src: AVATAR_ASSETS + 'angel.png' },
    { key: 'travelers', name: 'Giô-sép & Ma-ri', src: AVATAR_ASSETS + 'travelers.png' },
    { key: 'simeon', name: 'Si-mê-ôn', src: AVATAR_ASSETS + 'simeon.png' },
    { key: 'anna', name: 'An-ne', src: AVATAR_ASSETS + 'anna.png' },
    { key: 'ma-ri', name: 'Ma-ri', src: AVATAR_ASSETS + 'ma-ri.png' },
    { key: 'gio-sep', name: 'Giô-sép', src: AVATAR_ASSETS + 'gio-sep.png' },
    { key: 'e-li-sa-bet', name: 'Ê-li-sa-bét', src: AVATAR_ASSETS + 'e-li-sa-bet.png' },
    { key: 'xa-cha-ri', name: 'Xa-cha-ri', src: AVATAR_ASSETS + 'xa-cha-ri.png' },
    { key: 'giang-bap-tit', name: 'Giăng Báp-tít', src: AVATAR_ASSETS + 'giang-bap-tit.png' },
    { key: 'phi-e-ro', name: 'Phi-e-rơ', src: AVATAR_ASSETS + 'phi-e-ro.png' },
    { key: 'giang', name: 'Giăng', src: AVATAR_ASSETS + 'giang.png' },
    { key: 'gia-co', name: 'Gia-cơ', src: AVATAR_ASSETS + 'gia-co.png' },
    { key: 'anh-re', name: 'Anh-rê', src: AVATAR_ASSETS + 'anh-re.png' },
    { key: 'tho-ma', name: 'Thô-ma', src: AVATAR_ASSETS + 'tho-ma.png' },
    { key: 'ma-thi-o', name: 'Ma-thi-ơ', src: AVATAR_ASSETS + 'ma-thi-o.png' },
    { key: 'phao-lo', name: 'Phao-lô', src: AVATAR_ASSETS + 'phao-lo.png' },
    { key: 'moi-se', name: 'Môi-se', src: AVATAR_ASSETS + 'moi-se.png' },
    { key: 'da-vit', name: 'Đa-vít', src: AVATAR_ASSETS + 'da-vit.png' },
    { key: 'da-ni-en', name: 'Đa-ni-ên', src: AVATAR_ASSETS + 'da-ni-en.png' },
    { key: 'e-li', name: 'Ê-li', src: AVATAR_ASSETS + 'e-li.png' },
    { key: 'e-xo-te', name: 'Ê-xơ-tê', src: AVATAR_ASSETS + 'e-xo-te.png' },
    { key: 'ru-to', name: 'Ru-tơ', src: AVATAR_ASSETS + 'ru-to.png' },
    { key: 'gio-sue', name: 'Giô-suê', src: AVATAR_ASSETS + 'gio-sue.png' },
    { key: 'no-e', name: 'Nô-ê', src: AVATAR_ASSETS + 'no-e.png' },
  ],
};
