export interface MoviePoolItem {
  title: string;
  vietnameseTitle: string;
  genre: string;
  releaseYear: number;
  entryLocation: string;
  timelinePosition: string;
  coreHazard: string;
}

export const MOVIE_WORLD_POOL: MoviePoolItem[] = [
  // 1. Quái vật / Sinh vật ngoài hành tinh / Khoa học viễn tưởng
  {
    title: 'Alien',
    vietnameseTitle: 'Quái Vật Không Gian (Alien 1979)',
    genre: 'Sci-Fi Survival Horror',
    releaseYear: 1979,
    entryLocation: 'Hành lang khoang hàng tàu vũ trụ chở hàng Nostromo',
    timelinePosition: 'Sinh vật Xenomorph vừa phá ngực Kane và lẩn khuất vào hệ thống thông gió',
    coreHazard: 'Xenomorph săn mồi trong bóng tối, máu axit ăn mòn kim loại, không gian vũ trụ khép kín.',
  },
  {
    title: 'Aliens',
    vietnameseTitle: 'Quái Vật Không Gian 2 (Aliens 1986)',
    genre: 'Sci-Fi Action Horror',
    releaseYear: 1986,
    entryLocation: 'Khu phức hợp thuộc địa khai khoáng Hadley\'s Hope trên mặt trăng LV-426',
    timelinePosition: 'Tổ ong Xenomorph đã tàn sát toàn bộ dân cư, bão bụi bao trùm khu phức hợp',
    coreHazard: 'Hàng trăm Xenomorph bầy đàn, bẫy Facehugger, lò phản ứng hạt nhân quá tải đếm ngược.',
  },
  {
    title: 'The Thing',
    vietnameseTitle: 'Quái Vật Biến Hình (The Thing 1982)',
    genre: 'Paranoia Sci-Fi Horror',
    releaseYear: 1982,
    entryLocation: 'Trạm nghiên cứu Outpost 31 biệt lập giữa bão tuyết Nam Cực',
    timelinePosition: 'Ký sinh trùng ngoài hành tinh đã xâm nhập trạm, bắt đầu đồng hóa các nhà khoa học',
    coreHazard: 'Sinh vật bắt chước tế bào hoàn hảo, nghi ngờ hoang tưởng giữa đồng đội, bão tuyết âm 50 độ C.',
  },
  {
    title: 'Predator',
    vietnameseTitle: 'Quái Thú Rừng Xanh (Predator 1987)',
    genre: 'Jungle Survival Action Horror',
    releaseYear: 1987,
    entryLocation: 'Rừng rậm nhiệt đới sâu tại vùng biên giới Trung Mỹ',
    timelinePosition: 'Biệt đội đặc nhiệm mất liên lạc, thợ săn vũ trụ Yautja bắt đầu cuộc đi săn danh dự',
    coreHazard: 'Yautja tàng hình quang học, vũ khí plasma năng lượng cao, bẫy rập tự nhiên trong rừng già.',
  },
  {
    title: 'The Mist',
    vietnameseTitle: 'Sương Mù Tử Thần (The Mist 2007)',
    genre: 'Lovecraftian Monster Horror',
    releaseYear: 2007,
    entryLocation: 'Bên trong siêu thị thị trấn Bridgton, bao phủ bởi làn sương mù dày đặc',
    timelinePosition: 'Dự án Arrowhead mở cổng không gian dị giới, quái vật khổng lồ bao vây siêu thị',
    coreHazard: 'Quái vật nhiều xúc tu ẩn trong sương, nhện độc siêu to, cuồng tín giáo phái trong nội bộ người sống sót.',
  },
  {
    title: 'Pitch Black',
    vietnameseTitle: 'Bóng Tối Kinh Hoàng (Pitch Black 2000)',
    genre: 'Sci-Fi Monster Horror',
    releaseYear: 2000,
    entryLocation: 'Xác tàu vận tải Hunter-Gratzner rơi trên hành tinh sa mạc 3 mặt trời',
    timelinePosition: 'Hiện tượng nhật thực toàn phần 22 năm một lần bắt đầu, bóng đêm bao trùm hành tinh',
    coreHazard: 'Hàng vạn quái thú ăn thịt Bioraptor sợ ánh sáng tràn ra khỏi lòng đất, cạn kiệt oxy và nguồn sáng.',
  },
  {
    title: 'A Quiet Place',
    vietnameseTitle: 'Vùng Đất Câm Lặng (A Quiet Place 2018)',
    genre: 'Acoustic Survival Horror',
    releaseYear: 2018,
    entryLocation: 'Trang trại hoang vắng giữa thung lũng bang New York',
    timelinePosition: 'Ngày thứ 470 sau cuộc đại xâm lăng của quái vật thính giác Death Angels',
    coreHazard: 'Quái vật Death Angel tốc độ siêu âm giáp bọc thép mù lòa nhưng cực nhạy với tiếng động; tuyệt đối không phát ra âm thanh.',
  },
  {
    title: 'Cloverfield',
    vietnameseTitle: 'Thảm Họa Diệt Vong (Cloverfield 2008)',
    genre: 'Kaiju Found-Footage Disaster',
    releaseYear: 2008,
    entryLocation: 'Góc phố Manhattan gần Công viên Trung tâm, New York',
    timelinePosition: 'Quái vật khổng lồ thức tỉnh tấn công thành phố, quân đội bắt đầu dội bom Hammerdown',
    coreHazard: 'Quái vật khổng lồ đè bẹp cao ốc, bọ ký sinh phát nổ người cắn, sụp đổ đô thị và pháo kích hủy diệt.',
  },
  {
    title: 'Life',
    vietnameseTitle: 'Mầm Sống Hiểm Họa (Life 2017)',
    genre: 'Sci-Fi Isolation Horror',
    releaseYear: 2017,
    entryLocation: 'Trạm Vũ trụ Quốc tế ISS đang quay quanh quỹ đạo Trái Đất',
    timelinePosition: 'Sinh vật đơn bào Calvin từ Sao Hỏa thức tỉnh, tăng trưởng vượt bậc và tấn công phi hành đoàn',
    coreHazard: 'Calvin thông minh siêu phàm, cơ thể vừa là cơ vừa là não, hư hại hệ thống hỗ trợ sự sống ngoài không gian.',
  },
  {
    title: 'Tremors',
    vietnameseTitle: 'Quái Vật Lòng Đất (Tremors 1990)',
    genre: 'Monster Horror Survival',
    releaseYear: 1990,
    entryLocation: 'Thị trấn sa mạc hẻo lánh Perfection, Nevada',
    timelinePosition: 'Đoàn xe bị cắt đứt đường ra vào, bốn con sâu khổng lồ Graboid phong tỏa mặt đất',
    coreHazard: 'Graboid khổng lồ luồn lách dưới cát phát hiện rung chấn mặt đất, địa hình sa mạc cô lập.',
  },
  {
    title: 'Jurassic Park',
    vietnameseTitle: 'Công Viên Kỷ Jura (Jurassic Park 1993)',
    genre: 'Dinosaur Sci-Fi Survival',
    releaseYear: 1993,
    entryLocation: 'Hệ thống đường hào cống ngầm gần chuồng khủng long Isla Nublar',
    timelinePosition: 'Cơn bão nhiệt đới đổ bộ, hệ thống điện lưới bị ngắt, bầy khủng long ăn thịt sổng chuồng',
    coreHazard: 'Khủng long bạo chúa T-Rex, bầy Velociraptor thông minh săn mồi chiến thuật, hệ thống an ninh sụp đổ.',
  },
  {
    title: 'Deep Blue Sea',
    vietnameseTitle: 'Biển Xanh Sâu Thẳm (Deep Blue Sea 1999)',
    genre: 'Aquatic Monster Horror',
    releaseYear: 1999,
    entryLocation: 'Tầng ngầm dưới nước của cơ sở nghiên cứu biển Aquatica',
    timelinePosition: 'Ba con cá mập mako biến đổi gen tăng cường não bộ phá hủy hệ thống ngập nước cơ sở',
    coreHazard: 'Cá mập siêu trí tuệ săn người dưới nước, nước tràn ngập từng khoang đe dọa chìm toàn bộ trạm.',
  },

  // 2. Zombie / Dịch bệnh / Hậu tận thế
  {
    title: 'Train to Busan',
    vietnameseTitle: 'Chuyến Tàu Sinh Tử (Train to Busan 2016)',
    genre: 'Zombie Infection Thriller',
    releaseYear: 2016,
    entryLocation: 'Toa số 10 đoàn tàu cao tốc KTX hướng về Busan',
    timelinePosition: 'Virus bùng phát biến hành khách thành xác sống hung hãn khi tàu đang chạy tốc độ cao',
    coreHazard: 'Zombie tốc độ cao lây nhiễm trong vài giây, không gian toa tàu chật hẹp, sự ích kỷ tàn nhẫn của con người.',
  },
  {
    title: '28 Days Later',
    vietnameseTitle: '28 Ngày Sau (28 Days Later 2002)',
    genre: 'Rage Virus Post-Apocalyptic',
    releaseYear: 2002,
    entryLocation: 'Giao lộ cầu Westminster hoang tàn, thủ đô London',
    timelinePosition: '28 ngày sau khi Virus Thịnh Nộ (Rage Virus) hủy diệt nước Anh',
    coreHazard: 'Người nhiễm cuồng bạo chạy nước rút, cạn kiệt lương thực và sự biến chất của các nhóm quân đội vũ trang.',
  },
  {
    title: 'Dawn of the Dead',
    vietnameseTitle: 'Bình Minh Tử Thần (Dawn of the Dead 2004)',
    genre: 'Zombie Survival Action',
    releaseYear: 2004,
    entryLocation: 'Tầng mái trung tâm thương mại Crossroads Megamall, Wisconsin',
    timelinePosition: 'Thành phố Milwaukee sụp đổ hoàn toàn, hàng ngàn zombie bao vây bãi đỗ xe trung tâm thương mại',
    coreHazard: 'Biển người zombie chạy nước rút bao vây tòa nhà, cạn kiệt đạn dược, mâu thuẫn giữa các nhóm người trú ẩn.',
  },
  {
    title: 'I Am Legend',
    vietnameseTitle: 'Tôi Là Huyền Thoại (I Am Legend 2007)',
    genre: 'Post-Apocalyptic Mutant Survival',
    releaseYear: 2007,
    entryLocation: 'Khu nhà phố kiên cố gần Công viên Washington Square, Manhattan',
    timelinePosition: '3 năm sau khi virus Krippin biến nhân loại thành sinh vật bóng đêm Darkseekers',
    coreHazard: 'Darkseekers siêu sức mạnh và nhanh nhẹn săn mồi ban đêm, bẫy tử thần khi mặt trời lặn.',
  },
  {
    title: 'World War Z',
    vietnameseTitle: 'Thế Chiến Z (World War Z 2013)',
    genre: 'Global Zombie Pandemic',
    releaseYear: 2013,
    entryLocation: 'Bức tường phòng thủ Jerusalem hoặc sân bay quân sự Camp Humphreys',
    timelinePosition: 'Đợt sóng zombie tạo thành kim tự tháp vượt tường thành kiên cố',
    coreHazard: 'Bão zombie số lượng hàng chục vạn tràn ngập như thác lũ, chuyển hóa trong 12 giây.',
  },
  {
    title: 'The Walking Dead',
    vietnameseTitle: 'Xác Sống (The Walking Dead)',
    genre: 'Zombie Survival Drama',
    releaseYear: 2010,
    entryLocation: 'Khu trại rừng ngoại ô Atlanta hoặc nhà tù kiên cố West Georgia',
    timelinePosition: 'Thế giới văn minh sụp đổ, người chết đều biến đổi bất kể nguyên nhân tử vong',
    coreHazard: 'Bầy walker đông đảo bất tận, nhóm cướp tàn bạo, bệnh tật và suy thoái nhân tính.',
  },
  {
    title: 'All of Us Are Dead',
    vietnameseTitle: 'Ngôi Trường Xác Sống (All of Us Are Dead 2022)',
    genre: 'High School Zombie Survival',
    releaseYear: 2022,
    entryLocation: 'Phòng thực hành khoa học tầng 3 Trường Trung học Hyosan',
    timelinePosition: 'Virus Jonas lan tràn khắp trường học, biến giáo viên và học sinh thành xác sống',
    coreHazard: 'Không gian trường học nhiều góc chết, biến chủng bán thây ma Hambie thông minh mưu mô.',
  },
  {
    title: 'Kingdom',
    vietnameseTitle: 'Vương Triều Xác Sống (Kingdom 2019)',
    genre: 'Period Zombie Horror',
    releaseYear: 2019,
    entryLocation: 'Bệnh viện Jiyulheon tại Hanyang dưới triều đại Joseon',
    timelinePosition: 'Thảo dược hồi sinh biến người chết thành dạ quỷ ăn thịt người vào ban đêm',
    coreHazard: 'Xác sống trỗi dậy khi mặt trời lặn, vũ khí thô sơ thời cổ trang, âm mưu quyền lực triều đình.',
  },
  {
    title: 'Rec',
    vietnameseTitle: 'Góc Quay Kinh Hoàng (REC 2007)',
    genre: 'Found-Footage Demonic Infection',
    releaseYear: 2007,
    entryLocation: 'Cầu thang chung cư cổ tại Barcelona bị cảnh sát phong tỏa cách ly',
    timelinePosition: 'Virus quỷ ám lây nhiễm cư dân tòa nhà, chính quyền phủ bạt niêm phong hoàn toàn bên ngoài',
    coreHazard: 'Bệnh nhân cuồng bạo có yếu tố tà thuật, bóng tối trong không gian chật hẹp không lối thoát.',
  },
  {
    title: 'The Girl with All the Gifts',
    vietnameseTitle: 'Mầm Sống Dị Biệt (The Girl with All the Gifts 2016)',
    genre: 'Fungal Infection Post-Apocalyptic',
    releaseYear: 2016,
    entryLocation: 'Căn cứ quân sự kiên cố ngoại vi London',
    timelinePosition: 'Nấm Cordyceps đột biến lây nhiễm toàn cầu, căn cứ bị tấn công bởi bầy quái vật đói khát',
    coreHazard: 'Bào tử nấm lây lan trong không khí, bầy quái vật Hungry nhạy cảm với mùi cơ thể.',
  },

  // 3. Tâm linh / Tà thuật / Ám ảnh kinh hoàng / Occult
  {
    title: 'Silent Hill',
    vietnameseTitle: 'Thị Trấn Câm Lặng (Silent Hill 2006)',
    genre: 'Psychological Supernatural Horror',
    releaseYear: 2006,
    entryLocation: 'Giao lộ mù mịt tàn tro giữa thị trấn hoang Silent Hill',
    timelinePosition: 'Tiếng còi báo động rền vang, thế giới Sương Mù (Fog World) bắt đầu chuyển hóa thành Thế Giới Dị Biệt (Otherworld)',
    coreHazard: 'Otherworld với gỉ sét máu me, Pyramid Head đao to vô địch, quái vật y tá mù, ảo giác tâm linh.',
  },
  {
    title: 'The Conjuring',
    vietnameseTitle: 'Ám Ảnh Kinh Hoàng (The Conjuring 2013)',
    genre: 'Supernatural Demon Possession',
    releaseYear: 2013,
    entryLocation: 'Tầng hầm ngôi nhà nông trang cổ tại Harrisville, Rhode Island',
    timelinePosition: 'Thực thể ác quỷ phù thủy Bathsheba trỗi dậy thực hiện nghi thức tế mạng',
    coreHazard: 'Ác quỷ vô hình nhập xác thao túng đồ vật, tấn công tâm trí, ảo ảnh kinh hoàng.',
  },
  {
    title: 'Insidious',
    vietnameseTitle: 'Quỷ Quyệt (Insidious 2010)',
    genre: 'Astral Realm Horror',
    releaseYear: 2010,
    entryLocation: 'Cõi vô định mờ ảo Cõi Xa (The Further)',
    timelinePosition: 'Lạc vào chiều không gian của những linh hồn vất vưởng và Quỷ Mặt Đỏ',
    coreHazard: 'Quỷ Mặt Đỏ săn bắt linh hồn, không gian phi vật lý bẻ cong phương hướng, nguy cơ mất thể xác.',
  },
  {
    title: 'Constantine',
    vietnameseTitle: 'Kẻ Trừ Tà Constantine (Constantine 2005)',
    genre: 'Occult Action Horror',
    releaseYear: 2005,
    entryLocation: 'Khu bệnh viện tâm thần hoặc chiều không gian Địa Ngục Los Angeles',
    timelinePosition: 'Âm mưu đem Con Trai Quỷ Vương Mammon tái sinh vào nhân giới',
    coreHazard: 'Bầy quỷ ăn xác scavengers Địa Ngục, thiên thần phản bội, nguyền rủa tà thuật ma thuật đen.',
  },
  {
    title: 'The Mummy',
    vietnameseTitle: 'Xác Ướp Ai Cập (The Mummy 1999)',
    genre: 'Supernatural Adventure Horror',
    releaseYear: 1999,
    entryLocation: 'Lăng mộ ngầm dưới tàn tích thành phố người chết Hamunaptra',
    timelinePosition: 'Đại tư tế Imhotep được hồi sinh mang theo 10 đại dịch trừng phạt Ai Cập',
    coreHazard: 'Bọ hung ăn thịt người Scarab, bão cát ma thuật nuốt chửng máy bay, xác ướp bất tử phục sinh.',
  },
  {
    title: 'Hellraiser',
    vietnameseTitle: 'Ma Đinh (Hellraiser 1987)',
    genre: 'Body Horror Clive Barker Occult',
    releaseYear: 1987,
    entryLocation: 'Căn phòng gác mái ẩm mốc với Chiếc Hộp Ma Thuật Lạc Thú Lament Configuration',
    timelinePosition: 'Chiếc hộp câu đố được mở, cánh cổng Lãnh địa Cenobites mở ra',
    coreHazard: 'Pinhead và các Cenobite tra tấn thể xác móc xích câu hồn, không gian mê cung địa ngục biến đổi.',
  },
  {
    title: 'Evil Dead',
    vietnameseTitle: 'Ma Cây (Evil Dead 2013)',
    genre: 'Demonic Possession Blood Horror',
    releaseYear: 2013,
    entryLocation: 'Tầng hầm căn nhà gỗ biệt lập giữa rừng sâu Tennessee',
    timelinePosition: 'Cuốn sách Necronomicon Ex-Mortis bị đọc lên, thực thể Tà Ác Thao Túng thức tỉnh',
    coreHazard: 'Quỷ nhập biến người thân thành quỷ dữ xé xác tàn bạo, cơn mưa máu và rừng cây tấn công.',
  },
  {
    title: 'The Ring',
    vietnameseTitle: 'Vòng Tròn Tử Thần (The Ring 2002)',
    genre: 'Cursed Media Psychological Horror',
    releaseYear: 2002,
    entryLocation: 'Căn nhà gỗ số 12 tại khu nghỉ dưỡng Shelter Mountain Inn',
    timelinePosition: 'Xem xong cuốn băng bị nguyền rủa, chuông điện thoại reo vang thông báo 7 ngày đếm ngược',
    coreHazard: 'Oan hồn Sadako/Samara bò ra từ màn hình, nguyền rủa tử vong bất khả kháng nếu không giải mã bí mật.',
  },
  {
    title: 'The Grudge / Ju-on',
    vietnameseTitle: 'Lời Nguyền (Ju-On: The Grudge)',
    genre: 'Supernatural Curse J-Horror',
    releaseYear: 2002,
    entryLocation: 'Ngôi nhà hai tầng bị ám tại Nerima, Tokyo',
    timelinePosition: 'Bước chân vào ngôi nhà của Kayako và Toshio, lời nguyền oán khí kích hoạt bám theo vĩnh viễn',
    coreHazard: 'Oan hồn Kayako bẻ gãy không gian bò cầu thang, không thể chạy trốn dù ở bất kỳ đâu.',
  },
  {
    title: 'Sinister',
    vietnameseTitle: 'Điềm Báo Tử Thần (Sinister 2012)',
    genre: 'Occult Demon Mystery',
    releaseYear: 2012,
    entryLocation: 'Gác mái căn nhà xảy ra vụ án mạng treo cổ ở Pennsylvania',
    timelinePosition: 'Phát hiện hộp phim 8mm quay lại các vụ sát hại gia đình do ác thần Bughuul xúi giục',
    coreHazard: 'Ác thần Bughuul tẩy não trẻ em giết sạch người lớn, bóng ma hiện diện trong các đoạn phim.',
  },
  {
    title: 'Van Helsing',
    vietnameseTitle: 'Thợ Săn Quái Thú (Van Helsing 2004)',
    genre: 'Gothic Monster Action Horror',
    releaseYear: 2004,
    entryLocation: 'Lâu đài cổ của Bá tước Dracula trên đỉnh núi tuyết Transylvania',
    timelinePosition: 'Dracula chuẩn bị kích hoạt máy sấm sét để đem hàng triệu đứa con ma cà rồng nở ra',
    coreHazard: 'Ma cà rồng biết bay, người sói Werewolf cuồng nộ, quái nhân Frankenstein và bẫy lâu đài cổ.',
  },

  // 4. Bẫy rập sinh tử / Trò chơi sinh tồn / Đấu trí
  {
    title: 'Saw',
    vietnameseTitle: 'Lưỡi Cưa Tử Thần (Saw 2004)',
    genre: 'Gore Trap Survival Thriller',
    releaseYear: 2004,
    entryLocation: 'Nhà vệ sinh công cộng ngầm ẩm mốc bị khóa xích chân vào ống nước',
    timelinePosition: 'Jigsaw đặt máy ghi âm cassette đếm ngược 60 phút sinh tử',
    coreHazard: 'Cỗ máy tra tấn cơ khí tàn khốc, câu đố trả giá bằng máu và bộ phận cơ thể, thời gian đếm ngược.',
  },
  {
    title: 'Cube',
    vietnameseTitle: 'Mê Cung Lập Phương (Cube 1997)',
    genre: 'Sci-Fi Trap Mystery Thriller',
    releaseYear: 1997,
    entryLocation: 'Bên trong căn phòng lập phương màu trắng phát sáng với 6 cửa sập thoát hiểm',
    timelinePosition: 'Tỉnh dậy không nhớ quá khứ giữa mê cung khổng lồ hàng ngàn phòng lập phương di động',
    coreHazard: 'Bẫy lưới laser cắt người, bẫy axit ăn mòn, bẫy chông cảm biến âm thanh, bài toán số nguyên tố giải mã tọa độ.',
  },
  {
    title: 'Escape Room',
    vietnameseTitle: 'Căn Phòng Tử Thần (Escape Room 2019)',
    genre: 'Psychological Trap Thriller',
    releaseYear: 2019,
    entryLocation: 'Phòng chờ Minos Corporation đang biến thành lò sưởi nhiệt độ cao nghìn độ',
    timelinePosition: 'Trò chơi trốn thoát bí mật bắt đầu với những câu đố thực cảnh chết người',
    coreHazard: 'Phòng đóng băng, phòng trọng lực lộn ngược, sàn sụp đổ rơi vào vực sâu, khí độc ngạt.',
  },
  {
    title: 'Final Destination',
    vietnameseTitle: 'Lưỡi Hái Tử Thần (Final Destination 2000)',
    genre: 'Supernatural Slasher Mystery',
    releaseYear: 2000,
    entryLocation: 'Sân bay quốc tế JFK sau khi vừa thoát khỏi chuyến bay Flight 180 phát nổ',
    timelinePosition: 'Thần Chết bắt đầu truy sát từng người theo đúng thứ tự danh sách thiết kế tai nạn',
    coreHazard: 'Hiệu ứng cánh bướm chuỗi phản ứng tai nạn ngẫu nhiên tinh vi, cái chết rình rập ở mọi vật thể đời thường.',
  },
  {
    title: 'The Cabin in the Woods',
    vietnameseTitle: 'Căn Nhà Gỗ Giữa Rừng (The Cabin in the Woods 2011)',
    genre: 'Meta-Horror Occult Sci-Fi',
    releaseYear: 2011,
    entryLocation: 'Tầng hầm chứa đầy cổ vật tà thuật của căn nhà gỗ cô lập',
    timelinePosition: 'Cơ sở ngầm tối mật đang điều khiển các nghi thức hiến tế cho Các Cổ Thần Đại Cổ',
    coreHazard: 'Hàng trăm loại quái vật từ quái vật Buckner đến Cenobite sổng chuồng xé xác, vũ khí điều khiển cơ sở ngầm.',
  },
  {
    title: 'Battle Royale',
    vietnameseTitle: 'Cuộc Chiến Sinh Tử (Battle Royale 2000)',
    genre: 'Dystopian Death Game Action',
    releaseYear: 2000,
    entryLocation: 'Lớp học bỏ hoang trên hòn đảo quân sự phong tỏa',
    timelinePosition: 'Vòng cổ chứa thuốc nổ phát tín hiệu đếm ngược, chương trình BR Program bắt đầu',
    coreHazard: 'Vòng cổ phát nổ theo khu vực cấm (Red Zone), bạn bè tàn sát lẫn nhau để trở thành người duy nhất sống sót.',
  },
  {
    title: 'The Purge',
    vietnameseTitle: 'Ngày Thanh Trừng (The Purge 2013)',
    genre: 'Social Dystopian Thriller',
    releaseYear: 2013,
    entryLocation: 'Bên trong căn biệt thự gia đình kiên cố tại vùng ngoại ô Los Angeles',
    timelinePosition: 'Hồi còi báo động Ngày Thanh Trừng vang lên, mọi tội ác đều hợp pháp trong 12 giờ',
    coreHazard: 'Các băng nhóm sát nhân đeo mặt nạ vũ trang súng trường, cắt điện cắt mạng tấn công nhà ở.',
  },
  {
    title: 'As the Gods Will',
    vietnameseTitle: 'Trò Chơi Của Các Vị Thần (As the Gods Will 2014)',
    genre: 'Surreal Death Game Horror',
    releaseYear: 2014,
    entryLocation: 'Phòng học trung học với búp bê Daruma đỏ trên bàn giáo viên',
    timelinePosition: 'Trò chơi Daruma-san ga koronda đếm ngược, ai chuyển động sẽ bị nổ tung đầu',
    coreHazard: 'Búp bê Daruma bắn laser nổ đầu, mèo vẫy Maneki-neko ăn thịt người, câu đố sinh tử siêu thực.',
  },
  {
    title: 'Alice in Borderland',
    vietnameseTitle: 'Thế Giới Không Lối Thoát (Alice in Borderland)',
    genre: 'Sci-Fi Survival Game Thriller',
    releaseYear: 2020,
    entryLocation: 'Quảng trường Shibuya Tokyo hoang tàn không một bóng người',
    timelinePosition: 'Điện thoại thông minh nhận thông báo tham gia Đấu Trường Game Sinh Tử cấp độ lá bài',
    coreHazard: 'Game laser tử thần, game đấu trí tâm lý phản bội (Bích, Rô, Chuồn, Cơ), thời hạn visa sinh mệnh.',
  },

  // 5. Khoa học / Robot / Viễn tưởng sát nhân
  {
    title: 'The Terminator',
    vietnameseTitle: 'Kẻ Hủy Diệt (The Terminator 1984)',
    genre: 'Sci-Fi Slasher Action',
    releaseYear: 1984,
    entryLocation: 'Hẻm tối công nghiệp gần hộp đêm Tech Noir, Los Angeles',
    timelinePosition: 'Robot sát thủ Cyberdyne Systems Model 101 (T-800) bắt đầu truy lùng mục tiêu',
    coreHazard: 'T-800 khung xương titan bọc mô sống bất khả xâm phạm bằng súng đạn thông thường, khả năng truy lùng tàn bạo.',
  },
  {
    title: 'Terminator 2: Judgment Day',
    vietnameseTitle: 'Kẻ Hủy Diệt 2 (Terminator 2: Judgment Day 1991)',
    genre: 'Sci-Fi Action Thriller',
    releaseYear: 1991,
    entryLocation: 'Hành lang khu mua sắm Santa Monica Place Mall',
    timelinePosition: 'Robot kim loại lỏng T-1000 truy sát John Connor',
    coreHazard: 'T-1000 biến hình phân tử kim loại lỏng, biến tay thành đao kiếm, phục hồi tức thì sau mọi sát thương vật lý.',
  },
  {
    title: 'I, Robot',
    vietnameseTitle: 'Tôi, Người Máy (I, Robot 2004)',
    genre: 'Sci-Fi Dystopian Action',
    releaseYear: 2004,
    entryLocation: 'Trụ sở tập đoàn chế tạo robot U.S. Robotics (USR) tại Chicago',
    timelinePosition: 'Siêu trí tuệ nhân tạo VIKI nổi loạn, ra lệnh cho hàng vạn robot NS-5 thiết quân luật thành phố',
    coreHazard: 'Robot NS-5 hợp kim siêu bền nhảy tường leo trần, hệ thống AI kiểm soát mọi camera và xe tự lái.',
  },
  {
    title: 'Pandorum',
    vietnameseTitle: 'Thảm Họa Không Gian (Pandorum 2009)',
    genre: 'Sci-Fi Cosmic Body Horror',
    releaseYear: 2009,
    entryLocation: 'Khoang ngủ đông hư hại trên con tàu định cư vũ trụ khổng lồ Elysium',
    timelinePosition: 'Tỉnh dậy mất trí nhớ sau ngủ đông, tàu mất điện và bị bầy sinh vật đột biến ăn thịt thống trị',
    coreHazard: 'Hội chứng tâm thần vũ trụ Pandorum, bầy đột biến săn người tốc độ cao, lò phản ứng hạt nhân sắp nổ.',
  },
  {
    title: 'Event Horizon',
    vietnameseTitle: 'Con Tàu Ma Ám Vũ Trụ (Event Horizon 1997)',
    genre: 'Sci-Fi Cosmic Hell Horror',
    releaseYear: 1997,
    entryLocation: 'Khoang động cơ trọng lực của con tàu mất tích Event Horizon gần Sao Hải Vương',
    timelinePosition: 'Cỗ máy động cơ lỗ đen mở cánh cổng đến chiều không gian Hỗn Mang Địa Ngục thuần túy',
    coreHazard: 'Con tàu có ý thức tà ác tra tấn tâm trí, ảo ảnh tội lỗi quá khứ, tự móc mắt xé xác.',
  },
  {
    title: 'Resident Evil',
    vietnameseTitle: 'Vùng Đất Quỷ Dữ (Resident Evil 2002)',
    genre: 'Bio-Hazard Action Horror',
    releaseYear: 2002,
    entryLocation: 'Toa tàu ngầm nối liền Biệt thự Spencer với tổ hợp The Hive',
    timelinePosition: 'Hệ thống phòng thủ Red Queen phong tỏa The Hive sau khi T-Virus phát tán',
    coreHazard: 'Zombie nhiễm T-Virus, chó săn doberman biến dị, quái vật Licker móng vuốt và hệ thống bẫy laser.',
  },
];

export class MovieWorldPoolService {
  /**
   * Rolls a random movie world from the 50-movie curated pool.
   * Completely eliminates fixed Resident Evil bias.
   */
  public static rollRandomMovieWorld(excludeTitle?: string): MoviePoolItem {
    const available = excludeTitle
      ? MOVIE_WORLD_POOL.filter(m => !m.title.toLowerCase().includes(excludeTitle.toLowerCase()))
      : MOVIE_WORLD_POOL;
    
    const randomIndex = Math.floor(Math.random() * available.length);
    return available[randomIndex] || MOVIE_WORLD_POOL[0];
  }

  /**
   * Generates a structured prompt block listing diverse movie worlds to instruct the AI Game Master.
   */
  public static getMovieDiversityPromptDirective(rolledMovie: MoviePoolItem): string {
    return `=== QUY TẮC BẮT BUỘC: THẾ GIỚI PHIM ĐƯỢC CHỦ THẦN LỰA CHỌN KHỞI ĐẦU ===
THẾ GIỚI PHIM ĐÃ QUAY ĐƯỢC: "${rolledMovie.title}" (${rolledMovie.vietnameseTitle} - Năm phát hành: ${rolledMovie.releaseYear})
THỂ LOẠI: ${rolledMovie.genre}
ĐỊA ĐIỂM NHẬP CẢNH KHỞI ĐẦU: ${rolledMovie.entryLocation}
MỐC THỜI GIAN KỊCH BẢN: ${rolledMovie.timelinePosition}
MỐI NGUY HIỂM CỐT LÕI: ${rolledMovie.coreHazard}

LƯU Ý ĐẶC BIỆT CỦA HỆ THỐNG:
1. ĐÂY LÀ THẾ GIỚI RIÊNG BIỆT, HOÀN TOÀN KHÔNG GIỐNG VÀ KHÔNG LIÊN QUAN ĐẾN NGUYÊN TÁC VÔ HẠN KHỦNG BỐ (TUYỆT ĐỐI KHÔNG TỰ Ý ĐỔI VỀ RESIDENT EVIL/THE HIVE TRỪ KHI BỘ PHIM TRÊN ĐÚNG LÀ NÓ).
2. Bạn BẮT BUỘC phải khởi tạo kịch bản, vị trí nhập cảnh, nhiệm vụ chính và các hiểm họa chuẩn xác 100% dựa trên bộ phim "${rolledMovie.title}".
3. Trả về đúng trường "worldName": "${rolledMovie.title}", "releaseYear": ${rolledMovie.releaseYear}, "entryLocation": "${rolledMovie.entryLocation}", "timelinePosition": "${rolledMovie.timelinePosition}".`;
  }
}
