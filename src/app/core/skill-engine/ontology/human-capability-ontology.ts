import {
  AttributeAffinityVector,
  CapabilityCategory,
  CapabilityRarity,
} from '../models/skill-engine.models';

export interface OntologyEntry {
  canonicalName: string;
  aliases: string[];
  category: CapabilityCategory;
  rarity: CapabilityRarity;
  attributeAffinity: AttributeAffinityVector;
  biologicalBasis: string[];
  naturalLimitations: string[];
  normalizationTarget?: string;
  typicalProgression: string[];
}

/**
 * Knowledge Base & Ontology for Human Capabilities.
 * Serves as grounding and reference, not a closed whitelist.
 */
export const HUMAN_CAPABILITY_ONTOLOGY: OntologyEntry[] = [
  // SENSORY & PERCEPTUAL
  {
    canonicalName: 'Thính giác phân giải cao (Exceptional Auditory Discrimination)',
    aliases: [
      'auditory discrimination',
      'thính giác nhạy bén',
      'nghe tiếng bước chân',
      'phân biệt âm thanh',
      'pitch recognition',
      'absolute pitch',
    ],
    category: 'SENSORY',
    rarity: 'RARE',
    attributeAffinity: {
      strength: 0.0,
      spirit: 0.1,
      dexterity: 0.1,
      luck: 0.05,
      insight: 0.65,
      soul: 0.1,
    },
    biologicalBasis: [
      'Biến dị cấu trúc ốc tai hoặc vỏ não thính giác sơ cấp',
      'Tập luyện thính giác chuyên sâu ở nhạc sĩ hoặc chuyên gia định âm',
    ],
    naturalLimitations: [
      'Bị suy giảm trong môi trường tiếng ồn trắng hoặc chấn động mạnh',
      'Không thể nghe xuyên qua chân không hoặc vật cản cách âm hoàn toàn',
    ],
    typicalProgression: [
      'Phân biệt cao độ cơ bản',
      'Định vị nguồn âm trong không gian',
      'Phân tích tiếng bước chân và nhịp thở',
    ],
  },
  {
    canonicalName: 'Khứu giác vi thể sinh học (Olfactory Cue Discrimination)',
    aliases: [
      'olfactory chromesthesia',
      'smell emotions',
      'ngửi thấy cảm xúc',
      'phân biệt mùi hương',
      'khứu giác nhạy',
      'nhận diện mùi hóa chất',
    ],
    category: 'PERCEPTUAL',
    rarity: 'RARE',
    attributeAffinity: {
      strength: 0.0,
      spirit: 0.1,
      dexterity: 0.05,
      luck: 0.05,
      insight: 0.6,
      soul: 0.2,
    },
    biologicalBasis: [
      'Mật độ thụ thể khứu giác biểu mô cao',
      'Khả năng liên kết thụ thể thần kinh với các hợp chất Pheromone/Cortisol/Adrenaline bài tiết qua da',
    ],
    naturalLimitations: [
      'Bị bão hòa bởi mùi nồng gắt, hóa chất cay hoặc khói đặc',
      'Chỉ nhận biết dấu hiệu sinh lý (mồ hôi, stress, sợ hãi), không đọc được ý nghĩ',
    ],
    normalizationTarget: 'Nhận biết biến đổi sinh lý qua mùi hương (Olfactory Cue Discrimination)',
    typicalProgression: [
      'Phân biệt mùi đơn chất',
      'Nhận biết dấu hiệu sinh lý căng thẳng',
      'Phân tích thành phần hóa học mùi phức hợp',
    ],
  },
  {
    canonicalName: 'Quan sát vi biểu cảm & Nhận diện nói dối (Behavioral Deception Detection)',
    aliases: [
      'detect lies',
      'phát hiện nói dối',
      'đọc vị tâm lý',
      'nhìn thấu tâm can',
      'micro-expressions',
      'micro expressions',
    ],
    category: 'BEHAVIORAL',
    rarity: 'UNCOMMON',
    attributeAffinity: {
      strength: 0.0,
      spirit: 0.2,
      dexterity: 0.05,
      luck: 0.05,
      insight: 0.65,
      soul: 0.05,
    },
    biologicalBasis: [
      'Khả năng xử lý hình ảnh nhanh ở thùy đỉnh và vỏ não trán trước',
      'Kinh nghiệm thẩm vấn tâm lý hoặc phân tích hành vi con người',
    ],
    naturalLimitations: [
      'Không đảm bảo chính xác 100%; người có đào tạo phản gián có thể kiểm soát vi biểu cảm',
      'Không đọc được suy nghĩ, chỉ nhận diện sự bất nhất giữa hành vi và lời nói',
    ],
    normalizationTarget: 'Phân tích vi biểu cảm hành vi (Behavioral Deception Detection)',
    typicalProgression: [
      'Quan sát ánh mắt và cử chỉ bất thường',
      'Bắt nhịp vi biểu cảm co giật cơ mặt',
      'Phân tích ngữ điệu và cấu trúc lời nói bất nhất',
    ],
  },
  {
    canonicalName: 'Trí nhớ không gian cấu trúc (Exceptional Spatial Memory)',
    aliases: [
      'spatial memory',
      'trí nhớ không gian',
      'nhớ bản đồ',
      'định hướng địa hình',
      'photographic memory for spaces',
    ],
    category: 'MEMORY',
    rarity: 'UNCOMMON',
    attributeAffinity: {
      strength: 0.05,
      spirit: 0.15,
      dexterity: 0.1,
      luck: 0.05,
      insight: 0.6,
      soul: 0.05,
    },
    biologicalBasis: [
      'Sự phát triển vượt trội của tế bào lưới (grid cells) và tế bào địa điểm (place cells) tại hồi hải mã',
    ],
    naturalLimitations: [
      'Vẫn chịu ảnh hưởng của biến dạng địa hình mạnh hoặc môi trường đồng nhất không điểm mốc',
      'Cần quan sát ít nhất một lần để ghi nhận',
    ],
    typicalProgression: [
      'Tái hiện bản đồ tuyến đường đã đi',
      'Định vị góc khuất và điểm mù địa hình',
      'Dựng sơ đồ cấu trúc kiến trúc 3D trong tâm trí',
    ],
  },

  // MOTOR & PHYSICAL
  {
    canonicalName: 'Điều khiển cơ vận động tinh vi (Fine Motor Precision)',
    aliases: [
      'fine motor precision',
      'khéo tay',
      'phẫu thuật chính xác',
      'mổ xẻ tinh vi',
      'thao tác tinh xảo',
      'bàn tay thợ kim hoàn',
    ],
    category: 'MOTOR',
    rarity: 'UNCOMMON',
    attributeAffinity: {
      strength: 0.1,
      spirit: 0.15,
      dexterity: 0.55,
      luck: 0.05,
      insight: 0.15,
      soul: 0.0,
    },
    biologicalBasis: [
      'Mật độ thần kinh vận động ngoại biên cao ở đầu ngón tay',
      'Khả năng giữ ổn định khớp cổ tay và phản xạ ức chế run cơ',
    ],
    naturalLimitations: [
      'Giảm sút khi hạ thân nhiệt, mỏi cơ cực độ hoặc run do sốc adrenaline',
    ],
    typicalProgression: [
      'Thao tác dụng cụ tỉ mỉ',
      'Khâu nối mô / sửa chữa vi mạch tinh vi',
      'Thao tác cơ khí chính xác dưới áp lực cao',
    ],
  },
  {
    canonicalName: 'Phản xạ né tránh & Cảm quan cân bằng (Kinesthetic Balance & Reflexes)',
    aliases: [
      'balance',
      'giữ thăng bằng',
      'phản xạ nhanh',
      'thân pháp linh hoạt',
      'nhào lộn',
      'parkour',
    ],
    category: 'PHYSICAL',
    rarity: 'UNCOMMON',
    attributeAffinity: {
      strength: 0.2,
      spirit: 0.15,
      dexterity: 0.5,
      luck: 0.05,
      insight: 0.1,
      soul: 0.0,
    },
    biologicalBasis: [
      'Hệ thống tiền đình tai trong cực kỳ ổn định',
      'Thời gian dẫn truyền qua tủy sống và vỏ não vận động ngắn',
    ],
    naturalLimitations: [
      'Không thể né tránh vật thể bay vượt quá giới hạn thị giác và tốc độ cơ sinh học',
    ],
    typicalProgression: [
      'Giữ thăng bằng trên bề mặt hẹp / nghiêng',
      'Tiếp đất an toàn từ độ cao',
      'Chuyển hướng quán tính linh hoạt trong chiến đấu',
    ],
  },

  // TECHNICAL & PROFESSIONAL
  {
    canonicalName: 'Sơ cứu chấn thương & Cầm máu dã chiến (Field Trauma First Aid)',
    aliases: [
      'sơ cứu',
      'băng bó',
      'cứu thương',
      'first aid',
      'paramedic',
      'y tế dã chiến',
    ],
    category: 'TECHNICAL',
    rarity: 'COMMON',
    attributeAffinity: {
      strength: 0.1,
      spirit: 0.3,
      dexterity: 0.3,
      luck: 0.05,
      insight: 0.25,
      soul: 0.0,
    },
    biologicalBasis: [
      'Đào tạo y tế lâm sàng hoặc ứng phó tình huống khẩn cấp',
      'Kiểm soát tâm lý vững vàng trước máu me và chấn thương',
    ],
    naturalLimitations: [
      'Phụ thuộc vào trang bị y tế, thuốc sát trùng và dụng cụ cầm máu cơ bản',
      'Không thể thực hiện đại phẫu thuật trong môi trường thiếu vô trùng',
    ],
    typicalProgression: [
      'Cầm máu và nẹp cố định xương gãy',
      'Xử lý tràn khí màng phổi và sốc phản vệ dã chiến',
      'Ổn định dấu hiệu sinh tồn trong tình huống nguy kịch',
    ],
  },
  {
    canonicalName: 'Tháo lắp & Bảo trì vũ khí cơ khí (Firearm Maintenance & Mechanical Assembly)',
    aliases: [
      'bắn súng cơ bản',
      'sửa súng',
      'tháo lắp súng',
      'vũ khí cơ khí',
      'gun maintenance',
      'mechanic',
    ],
    category: 'TECHNICAL',
    rarity: 'COMMON',
    attributeAffinity: {
      strength: 0.15,
      spirit: 0.15,
      dexterity: 0.45,
      luck: 0.05,
      insight: 0.2,
      soul: 0.0,
    },
    biologicalBasis: [
      'Kinh nghiệm quân sự, săn bắn hoặc kỹ thuật viên cơ khí súng đạn',
    ],
    naturalLimitations: [
      'Cần dụng cụ tương thích và phụ tùng thay thế',
    ],
    typicalProgression: [
      'Tháo lắp và khắc phục kẹt đạn cơ bản',
      'Bảo trì nòng súng và hiệu chỉnh thước ngắm',
      'Sửa chữa và tùy biến cơ cấu hỏa lực trong điều kiện thiếu thốn',
    ],
  },
  {
    canonicalName: 'Truy vết & Nhận diện dấu vết dã ngoại (Tracking & Sign Recognition)',
    aliases: [
      'tracking',
      'truy vết',
      'theo dấu chân',
      'dấu vết động vật',
      'sinh tồn rừng rậm',
    ],
    category: 'PERCEPTUAL',
    rarity: 'UNCOMMON',
    attributeAffinity: {
      strength: 0.1,
      spirit: 0.2,
      dexterity: 0.15,
      luck: 0.05,
      insight: 0.5,
      soul: 0.0,
    },
    biologicalBasis: [
      'Khả năng quan sát chi tiết nhỏ (cành cây gãy, vết lún đất, sợi lông)',
      'Hiểu biết sâu sắc về hành vi sinh vật và môi trường tự nhiên',
    ],
    naturalLimitations: [
      'Bị xóa sạch bởi mưa lớn, gió bão hoặc bề mặt đá cứng hoàn toàn',
    ],
    typicalProgression: [
      'Nhận biết hướng di chuyển và thời gian dấu chân',
      'Ước tính trọng lượng, thương tích và tốc độ của đối tượng',
      'Dự đoán lộ trình và địa điểm phục kích tiềm năng',
    ],
  },

  // COGNITIVE & PSYCHOLOGICAL
  {
    canonicalName: 'Kiểm soát căng thẳng & Ức chế hoảng loạn (Stress Inoculation & Panic Suppression)',
    aliases: [
      'tinh thần thép',
      'bình tĩnh dưới áp lực',
      'chống hoảng loạn',
      'iron will',
      'composure',
    ],
    category: 'EMOTIONAL',
    rarity: 'UNCOMMON',
    attributeAffinity: {
      strength: 0.05,
      spirit: 0.65,
      dexterity: 0.05,
      luck: 0.05,
      insight: 0.2,
      soul: 0.0,
    },
    biologicalBasis: [
      'Khả năng ức chế hạch hạnh nhân (amygdala) của vỏ não trước trán',
      'Trải nghiệm thực chiến hoặc huấn luyện chịu đựng áp lực khắc nghiệt',
    ],
    naturalLimitations: [
      'Vẫn có ngưỡng chịu đựng; căng thẳng kéo dài không ngủ sẽ gây sụp đổ tâm thần',
    ],
    typicalProgression: [
      'Duy trì nhịp thở khi gặp nguy hiểm',
      'Đưa ra quyết định hợp lý trong lúc hoảng loạn',
      'Lãnh đạo và trấn an tinh thần đồng đội trong thảm họa',
    ],
  },
  {
    canonicalName: 'Phân tích suy luận logic & Nhận diện quy luật (Deductive Pattern Analysis)',
    aliases: [
      'suy luận logic',
      'nhận diện quy luật',
      'phân tích chiến thuật',
      'analytical thinking',
      'tactical analysis',
    ],
    category: 'COGNITIVE',
    rarity: 'UNCOMMON',
    attributeAffinity: {
      strength: 0.0,
      spirit: 0.2,
      dexterity: 0.05,
      luck: 0.05,
      insight: 0.7,
      soul: 0.0,
    },
    biologicalBasis: [
      'Khả năng trừu tượng hóa và tổng hợp dữ kiện nhanh của bán cầu não trái',
    ],
    naturalLimitations: [
      'Chỉ chính xác khi có đủ dữ kiện quan sát; không thể giải mã thông tin hoàn toàn thiếu',
    ],
    typicalProgression: [
      'Xâu chuỗi các manh mối rời rạc',
      'Phát hiện điểm bất thường trong bối cảnh',
      'Dự đoán bước đi và điểm yếu của mục tiêu',
    ],
  },
];
