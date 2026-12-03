import { Question } from './types';

export const DEFAULT_CHRISTMAS_QUESTIONS: Question[] = [
  // EASY (10 câu)
  {
    id: 'q-e1',
    type: 'multiple_choice',
    prompt: 'Thiên sứ nào báo tin cho Ma-ri rằng cô sẽ sinh Con?',
    options: ['Mi-ca-ên', 'Gáp-ri-ên', 'Ra-pha-ên', 'U-ri-ên'],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Lu-ca 1:26-31',
    explanation: 'Đức Chúa Trời sai thiên sứ Gáp-ri-ên đến thành Na-xa-rét báo tin cho Ma-ri.',
    tags: ['Tin mừng cho Ma-ri và Giô-sép'],
  },
  {
    id: 'q-e2',
    type: 'multiple_choice',
    prompt: 'Chúa Giê-xu giáng sinh tại thành nào?',
    options: ['Na-xa-rét', 'Giê-ru-sa-lem', 'Bết-lê-hem', 'Ca-bê-na-um'],
    answer: 2,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Ma-thi-ơ 2:1; Lu-ca 2:4-7',
    explanation: 'Giô-sép và Ma-ri từ Na-xa-rét lên thành Đa-vít là Bết-lê-hem và Chúa giáng sinh tại đó.',
    tags: ['Đêm Chúa giáng sinh'],
  },
  {
    id: 'q-e3',
    type: 'multiple_choice',
    prompt: 'Vì sao Giô-sép và Ma-ri đi từ Na-xa-rét đến Bết-lê-hem?',
    options: ['Đi lễ Vượt Qua', 'Theo lệnh kiểm tra dân số', 'Trốn vua Hê-rốt', 'Đi thăm bà Ê-li-sa-bét'],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Lu-ca 2:1-5',
    explanation: 'Hoàng đế Sê-sa Au-gút-tơ ra chiếu chỉ kiểm tra dân số khắp thiên hạ.',
    tags: ['Đêm Chúa giáng sinh'],
  },
  {
    id: 'q-e4',
    type: 'multiple_choice',
    prompt: 'Những người đầu tiên được thiên sứ báo tin Chúa giáng sinh là ai?',
    options: ['Các đạo sĩ phương Đông', 'Các thầy thông giáo', 'Những người chăn chiên', 'Vua Hê-rốt'],
    answer: 2,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Lu-ca 2:8-11',
    explanation: 'Thiên sứ hiện ra với những người chăn chiên đang canh giữ bầy chiên ban đêm ngoài đồng.',
    tags: ['Mục đồng & thiên sứ'],
  },
  {
    id: 'q-e5',
    type: 'multiple_choice',
    prompt: 'Khi mới sinh, Hài Nhi Giê-xu được đặt nằm ở đâu?',
    options: ['Trong cung điện', 'Trong máng cỏ', 'Trong nôi gỗ đàn hương', 'Trong đền thờ'],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Lu-ca 2:7',
    explanation: 'Ma-ri bọc con bằng khăn và đặt nằm trong máng cỏ vì nhà quán không có chỗ.',
    tags: ['Đêm Chúa giáng sinh'],
  },
  {
    id: 'q-e6',
    type: 'multiple_choice',
    prompt: 'Giô-sép làm nghề gì?',
    options: ['Đánh cá', 'Thợ mộc', 'Thu thuế', 'Chăn chiên'],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Ma-thi-ơ 13:55',
    explanation: 'Kinh Thánh ghi Chúa Giê-xu được người ta gọi là "con của bác thợ mộc".',
    tags: ['Tin mừng cho Ma-ri và Giô-sép'],
  },
  {
    id: 'q-e7',
    type: 'multiple_choice',
    prompt: 'Tên "Giê-xu" mang ý nghĩa nào sau đây?',
    options: ['Đấng ban bình an', 'Đấng giải cứu dân mình khỏi tội', 'Ngôi sao sáng', 'Vua của muôn vua'],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Ma-thi-ơ 1:21',
    explanation: 'Thiên sứ dặn đặt tên là Giê-xu vì chính Ngài sẽ cứu dân mình ra khỏi tội.',
    tags: ['Ý nghĩa Giáng Sinh'],
  },
  {
    id: 'q-e8',
    type: 'multiple_choice',
    prompt: 'Dấu hiệu trên trời đã dẫn đường cho các đạo sĩ tìm đến Bết-lê-hem là gì?',
    options: ['Cầu vồng', 'Một ngôi sao lạ', 'Đám mây sáng', 'Mặt trăng tròn'],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Ma-thi-ơ 2:2, 9',
    explanation: 'Các bác sĩ thấy ngôi sao của Ngài từ phương Đông và đi theo đến nơi Hài Nhi ở.',
    tags: ['Đạo sĩ & Hê-rốt'],
  },
  {
    id: 'q-e9',
    type: 'multiple_choice',
    prompt: 'Ma-ri đã đi thăm người bà con nào sau khi nhận tin từ thiên sứ?',
    options: ['Ma-thê', 'Ê-li-sa-bét', 'Rê-bê-ca', 'A-ne'],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Lu-ca 1:39-40',
    explanation: 'Ma-ri vội vã lên miền núi Giu-đê vào nhà Xa-cha-ri và chào hỏi bà Ê-li-sa-bét.',
    tags: ['Nhân vật phụ'],
  },
  {
    id: 'q-e10',
    type: 'multiple_choice',
    prompt: 'Cả đạo binh thiên đàng đã chúc tụng điều gì trước mặt những người chăn chiên?',
    options: [
      'Sức mạnh và quyền phép',
      'Sáng danh Chúa trên trời cao, bình an dưới đất',
      'Chiến thắng mọi kẻ thù',
      'Mùa màng bội thu',
    ],
    answer: 1,
    difficulty: 'easy',
    points: 1,
    timeLimitSec: 20,
    source: 'Lu-ca 2:14',
    explanation: '"Sáng danh Chúa trên các từng trời rất cao, bình an dưới đất, ân trạch cho loài người!"',
    tags: ['Mục đồng & thiên sứ'],
  },

  // MEDIUM (10 câu)
  {
    id: 'q-m1',
    type: 'multiple_choice',
    prompt: 'Các đạo sĩ đã dâng lên Hài Nhi Giê-xu những lễ vật nào?',
    options: [
      'Bạc, nhũ hương, dầu ô-liu',
      'Vàng, nhũ hương, một dược',
      'Vàng, ngọc trai, áo gấm',
      'Chiên con, lúa mì, rượu nho',
    ],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Ma-thi-ơ 2:11',
    explanation: 'Ba món lễ vật quý là vàng, nhũ hương và một dược.',
    tags: ['Đạo sĩ & Hê-rốt'],
  },
  {
    id: 'q-m2',
    type: 'multiple_choice',
    prompt: 'Vua nào tại Giu-đê đã tìm cách hãm hại Hài Nhi Giê-xu?',
    options: ['Vua Sê-sa', 'Vua Hê-rốt', 'Vua Phi-lát', 'Vua A-ghíp-ba'],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Ma-thi-ơ 2:3, 16',
    explanation: 'Vua Hê-rốt bối rối khi nghe tin có Vua dân Giu-đa mới sinh và ra lệnh sát hại các con trẻ.',
    tags: ['Đạo sĩ & Hê-rốt'],
  },
  {
    id: 'q-m3',
    type: 'multiple_choice',
    prompt: 'Danh hiệu "Em-ma-nu-ên" có nghĩa là gì?',
    options: [
      'Đức Chúa Trời là Đấng Chăn Giữ',
      'Đức Chúa Trời ở cùng chúng ta',
      'Đức Chúa Trời ban phước',
      'Đức Chúa Trời toàn năng',
    ],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Ma-thi-ơ 1:23',
    explanation: 'Lời tiên tri Ê-sai chép: Ngài sẽ được gọi là Em-ma-nu-ên, nghĩa là Đức Chúa Trời ở cùng chúng ta.',
    tags: ['Ý nghĩa Giáng Sinh'],
  },
  {
    id: 'q-m4',
    type: 'multiple_choice',
    prompt: 'Trong chiêm bao, thiên sứ báo cho Giô-sép đem gia đình lánh nạn sang nước nào?',
    options: ['Sy-ri', 'Ê-díp-tô (Ai Cập)', 'Ba-by-lôn', 'La Mã'],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Ma-thi-ơ 2:13',
    explanation: 'Thiên sứ dặn Giô-sép đem con trẻ và mẹ Ngài trốn sang xứ Ê-díp-tô cho đến khi Hê-rốt băng hà.',
    tags: ['Tin mừng cho Ma-ri và Giô-sép'],
  },
  {
    id: 'q-m5',
    type: 'multiple_choice',
    prompt: 'Người công chính nào đã bồng Hài Nhi Giê-xu trong đền thờ và chúc tụng Chúa?',
    options: ['Ni-cô-đêm', 'Si-mê-ôn', 'Giu-đa', 'Ca-i-pha'],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Lu-ca 2:25-28',
    explanation: 'Cụ Si-mê-ôn được Thánh Linh khải thị sẽ không chết trước khi thấy Đấng Christ của Chúa.',
    tags: ['Nhân vật phụ'],
  },
  {
    id: 'q-m6',
    type: 'multiple_choice',
    prompt: 'Nữ tiên tri cao tuổi nào tại đền thờ đã cảm tạ Chúa khi gặp Hài Nhi Giê-xu?',
    options: ['Bà Đê-bô-ra', 'Bà A-ne', 'Bà Ru-tơ', 'Bà Na-ô-mi'],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Lu-ca 2:36-38',
    explanation: 'Nữ tiên tri A-ne (con gái Pha-nu-ên, 84 tuổi) ngày đêm thờ phượng và rao truyền về Con Trẻ.',
    tags: ['Nhân vật phụ'],
  },
  {
    id: 'q-m7',
    type: 'multiple_choice',
    prompt: 'Thầy tế lễ Xa-cha-ri (cha của Giăng Báp-tít) bị điều gì vì nghi ngờ lời thiên sứ?',
    options: ['Mất thị lực', 'Bị câm cho đến ngày Giăng sinh ra', 'Bị mộng du', 'Không bước đi được'],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Lu-ca 1:20, 64',
    explanation: 'Xa-cha-ri bị câm cho đến khi ông viết tên con là Giăng trên tấm bảng nhỏ.',
    tags: ['Nhân vật phụ'],
  },
  {
    id: 'q-m8',
    type: 'multiple_choice',
    prompt: 'Giô-sép thuộc dòng dõi của vị vua nổi tiếng nào trong Cựu Ước?',
    options: ['Vua Sau-lơ', 'Vua Đa-vít', 'Vua Giô-si-a', 'Vua A-háp'],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Ma-thi-ơ 1:20; Lu-ca 2:4',
    explanation: 'Giô-sép thuộc nhà và dòng dõi vua Đa-vít nên phải trở về thành Đa-vít là Bết-lê-hem.',
    tags: ['Đêm Chúa giáng sinh'],
  },
  {
    id: 'q-m9',
    type: 'multiple_choice',
    prompt: 'Khi dâng Con trẻ tại đền thờ, Giô-sép và Ma-ri đã dâng của lễ gì theo luật pháp?',
    options: [
      'Một con bò tơ',
      'Một cặp chim gáy hoặc hai bồ câu con',
      'Mười đồng bạc',
      'Một bầy chiên',
    ],
    answer: 1,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Lu-ca 2:24',
    explanation: 'Theo luật Môi-se dành cho gia đình nghèo, họ dâng một cặp chim cu hoặc hai bồ câu con.',
    tags: ['Nhân vật phụ'],
  },
  {
    id: 'q-m10',
    type: 'multiple_choice',
    prompt: 'Tiên tri Ê-sai đã gọi Con Trẻ sẽ ban cho chúng ta là "Đấng Lạ Lùng, Đấng Mưu Luận, Chúa Bình An" và danh hiệu nào nữa?',
    options: [
      'Đức Chúa Trời Quyền Năng, Cha Đời Đời',
      'Vua Trên Trời, Đấng Toàn Tri',
      'Thầy Tế Lễ Cả, Đấng Phán Xét',
      'Ngọn Đèn Sáng, Mục Tử Nhân Lành',
    ],
    answer: 0,
    difficulty: 'medium',
    points: 2,
    timeLimitSec: 30,
    source: 'Ê-sai 9:5 (9:6 bản tiếng Anh)',
    explanation: 'Ê-sai 9:5 liệt kê: Đấng Lạ Lùng, Đấng Mưu Luận, Đức Chúa Trời Quyền Năng, Cha Đời Đời, Chúa Bình An.',
    tags: ['Lời hứa & tiên tri'],
  },

  // HARD (5 câu)
  {
    id: 'q-h1',
    type: 'multiple_choice',
    prompt: 'Nhà tiên tri nào đã nói trước rằng Đấng cai trị Ít-ra-ên sẽ ra từ Bết-lê-hem Ép-ra-ta?',
    options: ['Giê-rê-mi', 'Mi-chê', 'A-mốt', 'Đa-ni-ên'],
    answer: 1,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 45,
    source: 'Mi-chê 5:1 (5:2 bản tiếng Anh)',
    explanation: 'Tiên tri Mi-chê báo trước hàng trăm năm rằng Bết-lê-hem tuy nhỏ nhưng sẽ sinh Đấng cai trị.',
    tags: ['Lời hứa & tiên tri'],
  },
  {
    id: 'q-h2',
    type: 'multiple_choice',
    prompt: 'Ai là quan tổng trấn xứ Sy-ri vào thời điểm có chiếu chỉ kiểm tra dân số lần thứ nhất?',
    options: ['Bôn-xơ Phi-lát', 'Qui-ri-niu', 'Phê-lít', 'Phê-tu'],
    answer: 1,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 45,
    source: 'Lu-ca 2:2',
    explanation: 'Lu-ca ghi rõ: "Việc kiểm tra dân số này là trước hết, và nhằm lúc Qui-ri-niu làm tổng trấn xứ Sy-ri."',
    tags: ['Đêm Chúa giáng sinh'],
  },
  {
    id: 'q-h3',
    type: 'multiple_choice',
    prompt: 'Sau khi vua Hê-rốt qua đời, ai lên cai trị xứ Giu-đê khiến Giô-sép lo ngại nên đã đưa gia đình về Ga-li-lê?',
    options: ['Hê-rốt An-ti-ba', 'A-chê-la-u', 'Phi-líp', 'Ti-be-rơ'],
    answer: 1,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 45,
    source: 'Ma-thi-ơ 2:22',
    explanation: 'Nghe tin A-chê-la-u nối ngôi cha là Hê-rốt trị vì Giu-đê, Giô-sép sợ hãi và lánh về miền Ga-li-lê.',
    tags: ['Đạo sĩ & Hê-rốt'],
  },
  {
    id: 'q-h4',
    type: 'multiple_choice',
    prompt: 'Trong gia phả Ma-thi-ơ chương 1, ngoài Ma-ri, còn có bao nhiêu người phụ nữ khác được nhắc tên?',
    options: ['2 người', '4 người', '5 người', '3 người'],
    answer: 1,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 45,
    source: 'Ma-thi-ơ 1:3, 5, 6',
    explanation: 'Có 4 phụ nữ được ghi trước Ma-ri: Ta-ma, Ra-háp, Ru-tơ và vợ cũ của U-ri (Bát-sê-ba).',
    tags: ['Lời hứa & tiên tri'],
  },
  {
    id: 'q-h5',
    type: 'multiple_choice',
    prompt: 'Thầy tế lễ Xa-cha-ri phục vụ trong ban nào tại đền thờ?',
    options: ['Ban A-bi-a', 'Ban A-rôn', 'Ban Lê-vi', 'Ban Sa-đốc'],
    answer: 0,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 45,
    source: 'Lu-ca 1:5',
    explanation: 'Xa-cha-ri là thầy tế lễ thuộc ban A-bi-a, còn vợ ông là Ê-li-sa-bét thuộc dòng A-rôn.',
    tags: ['Nhân vật phụ'],
  },

  // FINAL QUESTIONS (5 câu)
  {
    id: 'q-f1',
    type: 'multiple_choice',
    prompt: 'Câu chung kết: Lời tiên tri "Ta đã gọi Con ta ra khỏi xứ Ê-díp-tô" được Ma-thi-ơ trích từ sách tiên tri nào?',
    options: ['Ô-sê', 'Ê-sai', 'Giô-ên', 'Xa-cha-ri'],
    answer: 0,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 60,
    source: 'Ma-thi-ơ 2:15 (Ô-sê 11:1)',
    explanation: 'Ma-thi-ơ trích Ô-sê 11:1 để cho thấy việc Chúa Giê-xu trở về từ Ai Cập ứng nghiệm lời tiên tri.',
    tags: ['Lời hứa & tiên tri'],
    isFinal: true,
  },
  {
    id: 'q-f2',
    type: 'multiple_choice',
    prompt: 'Câu chung kết: Theo Giăng 1:14, "Ngôi Lời đã trở nên xác thịt, ở giữa chúng ta, đầy ơn và..." điều gì?',
    options: ['Quyền phép', 'Lẽ thật', 'Bình an', 'Sự khôn ngoan'],
    answer: 1,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 60,
    source: 'Giăng 1:14',
    explanation: '"Ngôi Lời đã trở nên xác thịt, ở giữa chúng ta, đầy ơn và lẽ thật."',
    tags: ['Ý nghĩa Giáng Sinh'],
    isFinal: true,
  },
  {
    id: 'q-f3',
    type: 'multiple_choice',
    prompt: 'Câu chung kết: Theo Ga-la-ti 4:4, khi kỳ hạn đã được trọn, Đức Chúa Trời sai Con Ngài sinh ra bởi người nữ và sinh ra ở dưới gì?',
    options: ['Luật pháp', 'Ân điển', 'Ngôi sao', 'Giao ước mới'],
    answer: 0,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 60,
    source: 'Ga-la-ti 4:4',
    explanation: 'Đức Chúa Trời sai Con Ngài sinh ra bởi một người nữ, sinh ra dưới luật pháp để chuộc những kẻ ở dưới luật pháp.',
    tags: ['Ý nghĩa Giáng Sinh'],
    isFinal: true,
  },
  {
    id: 'q-f4',
    type: 'multiple_choice',
    prompt: 'Câu chung kết: Cụ Si-mê-ôn nói Hài Nhi Giê-xu là "Sự sáng soi muôn dân" và là gì của dân Ít-ra-ên?',
    options: ['Sức mạnh', 'Vinh hiển', 'Mão triều thiên', 'Thành lũy'],
    answer: 1,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 60,
    source: 'Lu-ca 2:32',
    explanation: '"Là sự sáng soi muôn dân, và là vinh hiển của dân Ít-ra-ên Ngài."',
    tags: ['Nhân vật phụ'],
    isFinal: true,
  },
  {
    id: 'q-f5',
    type: 'multiple_choice',
    prompt: 'Câu chung kết: Tước hiệu "Thần Bình An / Chúa Bình An" dành cho Đấng Mê-si-a xuất hiện ở chương mấy của sách Ê-sai?',
    options: ['Ê-sai 7', 'Ê-sai 9', 'Ê-sai 11', 'Ê-sai 53'],
    answer: 1,
    difficulty: 'hard',
    points: 3,
    timeLimitSec: 60,
    source: 'Ê-sai 9:5-6',
    explanation: 'Lời hứa về Con Trẻ giáng sinh với 5 danh hiệu cao quý nằm ở Ê-sai chương 9.',
    tags: ['Lời hứa & tiên tri'],
    isFinal: true,
  },
];

export interface QuestionValidationResult {
  valid: boolean;
  questions: Question[];
  errors: string[];
}

export function validateQuestionBank(raw: unknown): QuestionValidationResult {
  const errors: string[] = [];
  if (!Array.isArray(raw)) {
    return { valid: false, questions: [], errors: ['File JSON phải là một mảng (array) các câu hỏi.'] };
  }
  if (raw.length === 0) {
    return { valid: false, questions: [], errors: ['Bộ câu hỏi không được rỗng.'] };
  }

  const questions: Question[] = [];
  const seenIds = new Set<string>();

  raw.forEach((item, idx) => {
    const prefix = `Câu #${idx + 1}`;
    if (!item || typeof item !== 'object') {
      errors.push(`${prefix}: không phải object hợp lệ.`);
      return;
    }
    const q = item as Record<string, unknown>;
    const id = typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `upload-${idx + 1}`;
    if (seenIds.has(id)) {
      errors.push(`${prefix}: trùng id "${id}".`);
    }
    seenIds.add(id);

    if (typeof q.prompt !== 'string' || !q.prompt.trim()) {
      errors.push(`${prefix}: thiếu "prompt" (nội dung câu hỏi).`);
    }
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => typeof o !== 'string' || !o.trim())) {
      errors.push(`${prefix}: "options" phải là mảng đúng 4 đáp án chữ.`);
    }
    if (typeof q.answer !== 'number' || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) {
      errors.push(`${prefix}: "answer" phải là số nguyên 0..3.`);
    }
    if (q.difficulty !== 'easy' && q.difficulty !== 'medium' && q.difficulty !== 'hard') {
      errors.push(`${prefix}: "difficulty" phải là "easy", "medium", hoặc "hard".`);
    }
    if (typeof q.source !== 'string' || !q.source.trim()) {
      errors.push(`${prefix}: thiếu "source" (nguồn Kinh Thánh / tài liệu).`);
    }

    if (errors.length === 0) {
      questions.push({
        id,
        type: 'multiple_choice',
        prompt: String(q.prompt).trim(),
        options: [
          String((q.options as string[])[0]).trim(),
          String((q.options as string[])[1]).trim(),
          String((q.options as string[])[2]).trim(),
          String((q.options as string[])[3]).trim(),
        ],
        answer: q.answer as number,
        difficulty: q.difficulty as Question['difficulty'],
        points: typeof q.points === 'number' && q.points >= 0 ? q.points : undefined,
        timeLimitSec: typeof q.timeLimitSec === 'number' && q.timeLimitSec >= 5 ? q.timeLimitSec : undefined,
        source: String(q.source).trim(),
        explanation: typeof q.explanation === 'string' ? q.explanation.trim() : undefined,
        tags: Array.isArray(q.tags) ? q.tags.filter((t): t is string => typeof t === 'string') : undefined,
        isFinal: Boolean(q.isFinal),
      });
    }
  });

  return {
    valid: errors.length === 0,
    questions: errors.length === 0 ? questions : [],
    errors,
  };
}
