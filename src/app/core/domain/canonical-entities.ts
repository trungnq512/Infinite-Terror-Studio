import { 
  BaseRegistryEntity, 
  ItemRegistryEntity, 
  StatusRegistryEntity, 
  NpcRegistryEntity, 
  TeammateRegistryEntity, 
  WorldRegistryEntity,
  SkillRegistryEntity
} from './entity-registry.models.js';

export const CANONICAL_ENTITIES: BaseRegistryEntity[] = [
  // Status Registry Entries
  {
    id: 'status_clear_mind_01',
    kind: 'status',
    name: 'Tĩnh Tâm / Clear Mind',
    aliases: ['Clear Mind', 'Tĩnh Tâm'],
    description: 'Tăng khả năng kháng tinh thần, giảm sát thương hoảng loạn và chống kiểm soát tâm trí.',
    category: 'buff',
    conflictsWithStatusIds: ['status_mind_control_01', 'status_dizzy_01'],
    clearsStatusIds: ['status_fear_01'],
    statRequirementsToResist: { mentalForce: 120, intelligence: 100 },
    resultStatusIfOverriddenId: 'status_dizzy_01',
    defaultDurationTurns: 5
  } as StatusRegistryEntity,

  {
    id: 'status_mind_control_01',
    kind: 'status',
    name: 'Khống Chế Tâm Trí / Mind Control',
    aliases: ['Mind Control', 'Khống Chế Tâm Trí'],
    description: 'Sóng tinh thần từ quái vật ép bộ não tuân theo mệnh lệnh ngoại cảnh.',
    category: 'debuff',
    conflictsWithStatusIds: ['status_clear_mind_01'],
    statRequirementsToResist: { mentalForce: 120 },
    resultStatusIfOverriddenId: 'status_dizzy_01',
    defaultDurationTurns: 3
  } as StatusRegistryEntity,

  {
    id: 'status_dizzy_01',
    kind: 'status',
    name: 'Choáng Váng / Dizzy',
    aliases: ['Dizzy', 'Choáng Váng'],
    description: 'Tâm trí hỗn loạn do xung đột giữa khiên tinh thần và sóng áp đảo.',
    category: 'debuff',
    defaultDurationTurns: 2
  } as StatusRegistryEntity,

  {
    id: 'status_bleeding_01',
    kind: 'status',
    name: 'Chảy Máu / Bleeding',
    aliases: ['Chảy Máu'],
    description: 'Vết thương ngoài da liên tục làm giảm sinh lực.',
    category: 'debuff',
    defaultDurationTurns: 4
  } as StatusRegistryEntity,

  {
    id: 'status_fear_01',
    kind: 'status',
    name: 'Sợ Hãi / Fear',
    aliases: ['Fear', 'Sợ Hãi'],
    description: 'Nỗi sợ hãi bao trùm, làm giảm khả năng suy luận và tăng tiêu thụ thể lực.',
    category: 'debuff',
    conflictsWithStatusIds: ['status_clear_mind_01', 'status_adrenaline_01'],
    defaultDurationTurns: 3
  } as StatusRegistryEntity,

  {
    id: 'status_adrenaline_01',
    kind: 'status',
    name: 'Phấn Chấn Adrenaline / Adrenaline Rush',
    aliases: ['Adrenaline Rush', 'Adrenaline'],
    description: 'Hormone bộc phát, tạm thời bỏ qua cơn đau và tăng sức mạnh cơ bắp.',
    category: 'buff',
    clearsStatusIds: ['status_fear_01'],
    conflictsWithStatusIds: ['status_fear_01'],
    defaultDurationTurns: 2
  } as StatusRegistryEntity,

  {
    id: 'status_t_virus_infection_01',
    kind: 'status',
    name: 'Nhiễm T-Virus / T-Virus Infection',
    aliases: ['T-Virus', 'Infected'],
    description: 'Virus đang dần phá hủy cấu trúc gen, gây hoại tử và mất kiểm soát.',
    category: 'debuff',
    statRequirementsToResist: { cellVitality: 150, immunity: 100 },
    defaultDurationTurns: 10
  } as StatusRegistryEntity,

  // Item Registry Entries & Fragments
  {
    id: 'item_survival_knife_01',
    kind: 'item',
    name: 'Dao Găm Sinh Tồn M9',
    aliases: ['Dao M9', 'Dao găm'],
    description: 'Dao sinh tồn chuẩn quân đội bằng hợp kim titan.',
    durability: 100,
    maxDurability: 100,
    canFragment: true,
    fragmentResultIds: ['item_frag_knife_blade_01', 'item_frag_knife_handle_01']
  } as ItemRegistryEntity,

  {
    id: 'item_beretta_m92fs_01',
    kind: 'item',
    name: 'Súng Lục Beretta M92FS',
    aliases: ['Beretta', 'Súng lục M92'],
    description: 'Súng lục tiêu chuẩn của lực lượng S.T.A.R.S.',
    durability: 200,
    maxDurability: 200
  } as ItemRegistryEntity,

  {
    id: 'item_green_herb_01',
    kind: 'item',
    name: 'Thảo Dược Xanh / Green Herb',
    aliases: ['Green Herb', 'Cây thuốc xanh'],
    description: 'Loại thảo dược đặc trưng vùng núi Arklay, có khả năng cầm máu và hồi phục nhẹ.',
    utility: 'Hồi phục thể lực và chữa lành vết thương nhẹ'
  } as ItemRegistryEntity,

  {
    id: 'item_first_aid_spray_01',
    kind: 'item',
    name: 'Bình Xịt Sơ Cứu / First Aid Spray',
    aliases: ['First Aid Spray', 'Bình sơ cứu'],
    description: 'Dung dịch hóa học đặc chế của Umbrella giúp khép miệng vết thương tức thì.',
    utility: 'Hồi phục toàn bộ sinh lực và xóa bỏ các debuff chấn thương vật lý'
  } as ItemRegistryEntity,

  {
    id: 'item_frag_knife_blade_01',
    kind: 'item_fragment',
    name: 'Mảnh Thép Găm Sắc Nhọn',
    description: 'Mảnh thép vỡ từ dao M9, vẫn còn độ sắc để rạch dây hoặc dùng làm mũi tên.',
    utility: 'Cắt gọt, làm mũi nhọn tự chế',
    durability: 30,
    maxDurability: 30
  } as ItemRegistryEntity,

  {
    id: 'item_frag_knife_handle_01',
    kind: 'item_fragment',
    name: 'Cán Dao Cao Su Chịu Lực',
    description: 'Cán cao su bọc thép từ dao M9, dùng làm vật liệu gia cố.',
    utility: 'Vật liệu chế tạo',
    durability: 50,
    maxDurability: 50
  } as ItemRegistryEntity,

  // NPC Registry Entries
  {
    id: 'npc_tyrant_t103',
    kind: 'npc',
    name: 'Tyrant T-103',
    aliases: ['Tyrant', 'Trùm T-103'],
    description: 'Báo động sinh học cấp cao của Umbrella Corporation.',
    isBoss: true,
    threatLevel: 'HELL'
  } as NpcRegistryEntity,

  {
    id: 'npc_jill_valentine_01',
    kind: 'npc',
    name: 'Jill Valentine',
    aliases: ['Jill'],
    description: 'Thành viên lực lượng đặc nhiệm S.T.A.R.S., chuyên gia bẻ khóa và tháo gỡ bom mìn.',
    threatLevel: 'FRIENDLY'
  } as NpcRegistryEntity,

  {
    id: 'npc_albert_wesker_01',
    kind: 'npc',
    name: 'Albert Wesker',
    aliases: ['Wesker'],
    description: 'Đội trưởng Alpha Team của S.T.A.R.S., kẻ ẩn giấu âm mưu thâm độc sau chiếc kính râm.',
    threatLevel: 'UNKNOWN'
  } as NpcRegistryEntity,

  // Teammate Registry Entries
  {
    id: 'teammate_zheng_zha_01',
    kind: 'teammate',
    name: 'Trịnh Xá (Zheng Zha)',
    aliases: ['Trịnh Xá', 'Zheng Zha'],
    publicIdentity: 'Đội trưởng Đội Châu Á',
    description: 'Đồng đội thiện chiến sở hữu huyết thống Ma Cà Rồng và Nội Lực.',
    status: 'active'
  } as TeammateRegistryEntity,

  {
    id: 'teammate_lan_xiao_01',
    kind: 'teammate',
    name: 'Lâm Tuấn (Lan Xiao)',
    aliases: ['Lâm Tuấn'],
    publicIdentity: 'Phó đội trưởng',
    description: 'Bộ não của đội với khả năng phân tích tình huống cực kỳ nhạy bén.',
    status: 'active'
  } as TeammateRegistryEntity,

  // World Registry Entries
  {
    id: 'world_hive_01',
    kind: 'world',
    name: 'Biệt Thự Spencer & The Hive',
    aliases: ['The Hive', 'Tổ Ong'],
    description: 'Phòng thí nghiệm ngầm Raccoon City của Umbrella Corp.',
    movieContinuityId: 'resident_evil_1',
    hasSequelConsequences: true,
    environmentalRules: ['Khí độc T-Virus', 'Bảo hộ Chủ Thần 5 phút']
  } as WorldRegistryEntity,

  // Skill Registry Entries
  {
    id: 'skill_firearms_basic_01',
    kind: 'skill',
    name: 'Sử dụng Súng (Cơ bản)',
    aliases: ['Bắn súng', 'Firearms'],
    description: 'Khả năng nạp đạn, tháo chốt an toàn và ngắm bắn mục tiêu ở khoảng cách gần.',
    category: 'passive',
    rarity: 'F'
  } as SkillRegistryEntity,

  {
    id: 'skill_first_aid_01',
    kind: 'skill',
    name: 'Sơ cứu Y tế',
    aliases: ['Sơ cứu', 'First Aid'],
    description: 'Kỹ năng băng bó vết thương và xử lý các chấn thương nhẹ để cầm máu.',
    category: 'active',
    rarity: 'F'
  } as SkillRegistryEntity,

  {
    id: 'skill_gene_lock_1_01',
    kind: 'skill',
    name: 'Giải mã Khóa Gen (Tầng 1)',
    aliases: ['Khóa Gen 1', 'Genetic Lock 1'],
    description: 'Khai mở tiềm năng cơ thể, tăng vọt phản xạ và bản năng chiến đấu trong thời gian ngắn.',
    category: 'active',
    rarity: 'D'
  } as SkillRegistryEntity,

  {
    id: 'skill_martial_arts_basic_01',
    kind: 'skill',
    name: 'Võ thuật Cận chiến (Cơ bản)',
    aliases: ['Võ thuật', 'Martial Arts'],
    description: 'Kỹ năng chiến đấu tay không, biết cách sử dụng lực phát ra từ hông và vai.',
    category: 'passive',
    rarity: 'F'
  } as SkillRegistryEntity,

  {
    id: 'skill_lockpicking_01',
    kind: 'skill',
    name: 'Bẻ khóa (Lockpicking)',
    aliases: ['Bẻ khóa', 'Mở khóa'],
    description: 'Khả năng sử dụng dây thép hoặc công cụ chuyên dụng để mở các ổ khóa cơ học.',
    category: 'active',
    rarity: 'F'
  } as SkillRegistryEntity
];
