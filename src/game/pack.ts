import { BoardLength, ChanceCard, Challenge, GamePack, RoomEvent, Tile } from './types';

interface RegionTemplate {
  name: string;
  color: string;
  tileNames: string[];
}

const REGIONS: RegionTemplate[] = [
  {
    name: 'Na-xa-rét & Ga-li-lê',
    color: '#2E6F40',
    tileNames: [
      'Làng Na-xa-rét',
      'Tin từ thiên sứ',
      'Cánh đồng lúa',
      'Chuẩn bị lên đường',
      'Giếng nước',
      'Cổng làng Ga-li-lê',
      'Đồi ô-liu',
      'Bếp lửa sáng',
      'Lời cầu nguyện',
      'Đoàn khách qua đèo',
      'Trạm nghỉ ven suối',
    ],
  },
  {
    name: 'Đường sa mạc',
    color: '#A16207',
    tileNames: [
      'Bước chân đầu tiên',
      'Giữa sa mạc',
      'Ốc đảo',
      'Đoàn sao dẫn đường',
      'Đêm trên đường',
      'Ngã ba',
      'Cồn cát gió lớn',
      'Lửa trại đêm',
      'Suối nhỏ khô cạn',
      'Dấu chân lạc đà',
      'Bầu trời đầy sao',
      'Bình minh phương Đông',
    ],
  },
  {
    name: 'Giê-ru-sa-lem & Giu-đê',
    color: '#991B1B',
    tileNames: [
      'Cổng thành',
      'Nghỉ chân đêm',
      'Giê-ru-sa-lem',
      'Đền thờ',
      'Chợ đông đúc',
      'Hợp xướng thiên sứ',
      'Cung điện Hê-rốt',
      'Cuộn sách tiên tri',
      'Phố cổ Giu-đê',
      'Giếng Si-lô-ê',
      'Bức tường thành',
      'Ngã rẽ Bết-lê-hem',
    ],
  },
  {
    name: 'Bết-lê-hem',
    color: '#B45309',
    tileNames: [
      'Ngoại ô Bết-lê-hem',
      'Con đường đá',
      'Đồng cỏ chăn chiên',
      'Tin vui cho mục đồng',
      'Ngôi sao dừng lại',
      'Ánh sáng máng cỏ',
      'Bầy chiên yên bình',
      'Quán trọ đầy khách',
      'Đồi gió Bết-lê-hem',
      'Lời ca bình an',
      'Trước cửa hang đá',
    ],
  },
];

const PATTERN_12: Array<Tile['type']> = [
  'points',
  'chance',
  'points',
  'challenge',
  'rest',
  'points',
  'chance',
  'room_event',
  'challenge',
  'points',
  'chance',
  'rest',
];

export function buildBoard(length: BoardLength = 48): Tile[] {
  const tiles: Tile[] = [
    {
      index: 0,
      type: 'start',
      name: 'Na-xa-rét (Xuất phát)',
      region: REGIONS[0].name,
      regionColor: REGIONS[0].color,
    },
  ];

  const innerCount = length - 2;
  const perRegion = Math.floor(innerCount / 4);
  const pointValues = [1, 2, 2, 3];

  for (let i = 0; i < innerCount; i++) {
    const regionIdx = Math.min(3, Math.floor(i / Math.max(1, perRegion)));
    const region = REGIONS[regionIdx];
    const localIdx = i % PATTERN_12.length;
    let type = PATTERN_12[localIdx];

    if (i === innerCount - 1) {
      type = 'points';
    }

    const name = region.tileNames[i % region.tileNames.length];
    const value =
      type === 'points' ? pointValues[(i + regionIdx) % pointValues.length] : type === 'rest' ? 1 : undefined;

    tiles.push({
      index: i + 1,
      type,
      name,
      region: region.name,
      regionColor: region.color,
      value,
    });
  }

  tiles.push({
    index: length - 1,
    type: 'finish',
    name: 'Máng cỏ Bết-lê-hem (Đích)',
    region: REGIONS[3].name,
    regionColor: REGIONS[3].color,
  });

  return tiles;
}

export const CHANCE_CARDS: ChanceCard[] = [
  {
    id: 'chance-1',
    title: 'Ngôi sao dẫn đường',
    description: 'Ngôi sao chỉ lối sáng rực cho cả đoàn!',
    effects: [{ type: 'move', steps: 3 }],
  },
  {
    id: 'chance-2',
    title: 'Gió ngược sa mạc',
    description: 'Cát bay mù mịt, đoàn bị lùi 3 ô (không kích hoạt ô đáp xuống).',
    effects: [{ type: 'move', steps: -3 }],
  },
  {
    id: 'chance-3',
    title: 'Nhà trọ hết chỗ',
    description: 'Phải nghỉ ngoài trời một đêm — mất lượt kế tiếp.',
    effects: [{ type: 'skipTurn' }],
  },
  {
    id: 'chance-4',
    title: 'Thiên sứ báo tin',
    description: 'Tin vui đến bất ngờ! Đoàn được thêm 1 lượt.',
    effects: [{ type: 'extraTurn' }],
  },
  {
    id: 'chance-5',
    title: 'Lễ vật của đạo sĩ',
    description: 'Đoàn nhận được món quà quý giá.',
    effects: [{ type: 'addPoints', points: 3 }],
  },
  {
    id: 'chance-6',
    title: 'Mục đồng vội vã',
    description: 'Họ chạy đi tìm Hài Nhi: tiến 2 ô và nhận +1 ⭐.',
    effects: [
      { type: 'move', steps: 2 },
      { type: 'addPoints', points: 1 },
    ],
  },
  {
    id: 'chance-7',
    title: 'Hê-rốt gây rối',
    description: 'Con đường trở nên nguy hiểm: lùi 2 ô.',
    effects: [{ type: 'move', steps: -2 }],
  },
  {
    id: 'chance-8',
    title: 'Si-mê-ôn kiên nhẫn chờ đợi',
    description: 'Chờ đợi không uổng phí: nhận +2 ⭐.',
    effects: [{ type: 'addPoints', points: 2 }],
  },
  {
    id: 'chance-9',
    title: 'Đoàn người đông đúc',
    description: 'Chen chúc giữa đám đông — đổi chỗ với một đoàn tự chọn!',
    effects: [{ type: 'swapPosition' }],
  },
  {
    id: 'chance-10',
    title: 'Giấc mơ của Giô-sép',
    description: 'Được báo trước để tránh nguy hiểm: chặn 1 hiệu ứng xấu kế tiếp.',
    effects: [{ type: 'shield' }],
  },
  {
    id: 'chance-11',
    title: 'Đường tắt qua đồng cỏ',
    description: 'Tìm thấy lối đi gần hơn: tiến 2 ô.',
    effects: [{ type: 'move', steps: 2 }],
  },
  {
    id: 'chance-12',
    title: 'Cơ hội thứ hai',
    description: 'Trả lời thêm 1 câu thưởng: đúng thì tiến 2 ô!',
    effects: [{ type: 'askBonusQuestion', rewardSteps: 2 }],
  },
  {
    id: 'chance-13',
    title: 'Đêm tối gấp rút',
    description: 'Áp lực thời gian! Câu tiếp theo của đoàn chỉ có tối đa 20 giây để trả lời.',
    effects: [{ type: 'timePenalty', seconds: 20 }],
  },
  {
    id: 'chance-14',
    title: 'Chất vấn từ thầy thông giáo',
    description: 'Lượt tiếp theo đoàn bắt buộc phải rút câu hỏi từ bộ Khó!',
    effects: [{ type: 'forceDifficulty', difficulty: 'hard' }],
  },
];

export const CHALLENGES: Challenge[] = [
  {
    id: 'chal-1',
    title: 'Diễn không lời',
    kind: 'Diễn',
    instruction: 'Một thành viên diễn cảnh thiên sứ báo tin cho mục đồng (không nói), cả đoàn đoán.',
    durationSec: 60,
    rewardText: 'Tiến 3 ô',
    rewardType: 'move',
    rewardValue: 3,
  },
  {
    id: 'chal-2',
    title: 'Vẽ đoán Giáng Sinh',
    kind: 'Vẽ',
    instruction: 'Một người vẽ 2 biểu tượng (ngôi sao, máng cỏ, lạc đà...) trên giấy/bảng để cả đoàn đoán.',
    durationSec: 60,
    rewardText: 'Tiến 3 ô',
    rewardType: 'move',
    rewardValue: 3,
  },
  {
    id: 'chal-3',
    title: 'Tạo hình máng cỏ',
    kind: 'Tạo dáng',
    instruction: 'Cả đoàn đứng yên tạo dáng cảnh máng cỏ Giáng Sinh như bức tượng; cả phòng bình chọn.',
    durationSec: 30,
    rewardText: '+3 ⭐',
    rewardType: 'points',
    rewardValue: 3,
  },
  {
    id: 'chal-4',
    title: 'Hô khẩu hiệu đoàn',
    kind: 'Khẩu hiệu',
    instruction: 'Cả đoàn đồng thanh hô to và đều khẩu hiệu của mình!',
    durationSec: 20,
    rewardText: '+2 ⭐',
    rewardType: 'points',
    rewardValue: 2,
  },
  {
    id: 'chal-5',
    title: 'Hát một câu thánh ca',
    kind: 'Hát',
    instruction: 'Cả đoàn cùng hát rõ lời một câu thánh ca Giáng Sinh.',
    durationSec: 30,
    rewardText: '+2 ⭐',
    rewardType: 'points',
    rewardValue: 2,
  },
  {
    id: 'chal-6',
    title: 'Đọc nối tiếp Kinh Thánh',
    kind: 'Đọc',
    instruction: 'Mỗi người đọc nối tiếp 1 từ câu Lu-ca 2:11 ("Hôm nay tại thành Đa-vít..."). Đứt thì đọc lại.',
    durationSec: 30,
    rewardText: 'Tiến 2 ô',
    rewardType: 'move',
    rewardValue: 2,
  },
  {
    id: 'chal-7',
    title: 'Sắp xếp sự kiện',
    kind: 'Trí nhớ',
    instruction: 'Sắp xếp đúng thứ tự 4 sự kiện: Thiên sứ báo tin Ma-ri → Kiểm tra dân số → Mục đồng đến máng cỏ → Đạo sĩ dâng lễ vật.',
    durationSec: 40,
    rewardText: 'Tiến 3 ô',
    rewardType: 'move',
    rewardValue: 3,
  },
  {
    id: 'chal-8',
    title: 'Đoán nhân vật qua 3 gợi ý',
    kind: 'Đoán',
    instruction: 'Host đọc lần lượt 3 gợi ý về một nhân vật Giáng Sinh. Càng ít gợi ý càng nhiều sao!',
    durationSec: 45,
    rewardText: '+1 đến +3 ⭐',
    rewardType: 'points',
    rewardValue: 2,
    variableMax: 3,
  },
  {
    id: 'chal-9',
    title: 'Kể tên nhanh nhân vật',
    kind: 'Trí nhớ',
    instruction: 'Kể tên càng nhiều nhân vật trong tích Giáng Sinh càng tốt trong 30 giây.',
    durationSec: 30,
    rewardText: 'Tiến 1–4 ô',
    rewardType: 'move',
    rewardValue: 2,
    variableMax: 4,
  },
  {
    id: 'chal-10',
    title: 'Kể chuyện 30 giây (Từ cấm)',
    kind: 'Kể',
    instruction: 'Một người kể lại chuyện Chúa giáng sinh trong 30s mà không được nói từ "máng cỏ" và "ngôi sao".',
    durationSec: 30,
    rewardText: '+3 ⭐',
    rewardType: 'points',
    rewardValue: 3,
  },
];

export const ROOM_EVENTS: RoomEvent[] = [
  {
    id: 'room-1',
    title: 'Đoàn sao dẫn đường',
    description: 'Cả phòng đứng dậy đếm ngược đồng thanh từ 10 về 1! Host chấm khi cả phòng đồng đều.',
    mode: 'coop',
    rewardAllPoints: 1,
    rewardTriggerPoints: 2,
  },
  {
    id: 'room-2',
    title: 'Hợp xướng thiên sứ',
    description: 'Cả phòng cùng hát một câu điệp khúc bài "Đêm Thánh Vô Cùng" hoặc "Jingle Bells".',
    mode: 'coop',
    rewardAllPoints: 1,
    rewardTriggerPoints: 1,
  },
  {
    id: 'room-3',
    title: 'Câu hỏi toàn phòng',
    description: 'Mọi Captain của tất cả các đoàn thi bấm đáp án nhanh trên điện thoại!',
    mode: 'quiz_race',
    rewardFastestPoints: 3,
    rewardAllPoints: 1,
  },
];

export function createChristmasPack(boardLength: BoardLength = 48): GamePack {
  return {
    schemaVersion: 1,
    id: 'christmas-bethlehem-pixel',
    name: 'Đường Đến Bết-lê-hem (Pixel)',
    description: 'Pack Giáng Sinh phong cách RPG Pixel với các nhân vật Kinh Thánh.',
    theme: {
      styleVariant: 'pixel',
      colors: {
        bgCanvas: '#0F1B33',
        bgSurface: '#172748',
        bgCard: '#0B3D2E',
        accent: '#E8B73A',
        accentSecondary: '#B3202A',
        textPrimary: '#F7F5EE',
        textMuted: '#B8C4DD',
      },
      effectsEnabled: true,
      soundEnabled: true,
    },
    labels: {
      team: 'Đoàn',
      chance: 'Cơ hội',
      challenge: 'Thử thách',
      roomEvent: 'Cả phòng',
      points: 'Ngôi sao',
    },
    board: buildBoard(boardLength),
    chanceCards: CHANCE_CARDS,
    challenges: CHALLENGES,
    roomEvents: ROOM_EVENTS,
    teamPresets: [
      {
        name: 'Đoàn Mục Đồng',
        color: '#4ADE80',
        tokenKey: 'shepherd',
        slogan: 'Tỉnh thức giữa đêm, chạy đến Bết-lê-hem!',
      },
      {
        name: 'Đoàn Đạo Sĩ',
        color: '#A78BFA',
        tokenKey: 'magi',
        slogan: 'Ngôi sao dẫn lối, lễ vật dâng Vua!',
      },
      {
        name: 'Đoàn Thiên Sứ',
        color: '#FACC15',
        tokenKey: 'angel',
        slogan: 'Vinh danh Thiên Chúa, bình an dưới đất!',
      },
      {
        name: 'Đoàn Lữ Hành',
        color: '#60A5FA',
        tokenKey: 'travelers',
        slogan: 'Vững bước đường xa, hướng về máng cỏ!',
      },
      {
        name: 'Đoàn Si-mê-ôn',
        color: '#2DD4BF',
        tokenKey: 'simeon',
        slogan: 'Kiên nhẫn trông đợi ánh sáng cứu rỗi!',
      },
      {
        name: 'Đoàn A-ne',
        color: '#FB7185',
        tokenKey: 'anna',
        slogan: 'Hết lòng ngợi khen, rao truyền tin mừng!',
      },
    ],
  };
}
