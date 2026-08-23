# INFINITE TERROR — CANON HỢP NHẤT v6.11

> Trạng thái: **bản vận hành chuẩn**. Bản này hợp nhất bảy tài liệu nền: `Instruction`, `Gameplay-loop`, `Writing`, `Initialization`, `Canon-And-World-Principles`, `Core-God-System` và `God-System-Shop-Master-Prompt`.
>
> Mục tiêu là tạo một luật chơi duy nhất cho campaign: thế giới phim là thực tại đang sống; Chủ Thần là cơ chế lạnh lùng; người chơi có quyền lựa chọn nhưng không có quyền viết lại kết quả.
>
> **Patch v6.11 — 22/08/2026:** khóa ranh giới giữa roster Tiểu đội Luân hồi chính thức, tổ hành động tạm thời và NPC bản địa đi cùng; chốt việc Chủ Thần có thể tuyển thêm người luân hồi mà không làm mất registry cá nhân khi roster đông. Các contract kỹ thuật chỉ persist/validate luật này, không tạo luật world mới.

## 1. Thứ tự hiệu lực

| Phạm vi | Nguồn có quyền quyết định |
| --- | --- |
| Luật mô phỏng, quyền người chơi, hậu quả, chống plot armor | `Instruction` |
| Canon phim, NPC bản địa, phân nhánh nguyên tác | `Canon-And-World-Principles` |
| Chủ Thần, nhiệm vụ, điểm, đổi thưởng, chết/hồi sinh, đội | `Core-God-System` |
| Catalog, Rank, giá, progression, năng lượng, System-derived | `God-System-Shop-Master-Prompt` |
| Nhịp xử lý một lượt | `Gameplay-loop` |
| Góc nhìn, văn phong, định dạng | `Writing` |
| Khởi đầu của nhân vật mới và người dẫn nhập | `Initialization` |

Quy tắc xử lý mâu thuẫn:

1. Luật thuộc đúng phạm vi chuyên biệt thắng luật chung.
2. Một **quy tắc cứng/Final Principle** thắng ví dụ minh họa.
3. Không được dùng ví dụ cũ để phá luật đã chốt ở bản này.
4. Nếu canon nguồn không rõ, giữ mơ hồ hoặc tra cứu nguồn; không bịa chi tiết quyết định sống/chết.

### Single Source of Truth

Bản Canon Hợp Nhất v6.11 là rulebook vận hành; Unified System Prompt v2.14 là controller runtime bắt buộc đi kèm. Gói triển khai đầy đủ còn có năm contract kỹ thuật: `Local RAG Memory Contract v1.3`, `Turn Validation & Response QA Contract v1.3`, `Narrative Causality & Open-Scene Protocol v1.2`, `Narrative Enhancement Agent Contract v1.4` và `Data Format Validation Contract v1.0`. Các contract này chỉ quy định **bộ nhớ, boundary format, thứ tự kiểm tra, khung nhân quả cảnh và cách trình bày**; chúng không tạo luật world, không tạo canon và không được ghi đè Canon/Master. Bảy tài liệu gốc chỉ là tư liệu tham chiếu: không nạp song song như prompt đồng cấp, không dùng một quy tắc legacy để ghi đè Canon này. Chỉ tra cứu chúng khi Canon chưa có định nghĩa chuyên biệt; nếu có xung đột, phần legacy bị loại. Khi có xung đột, thứ tự là:

1. Bản vá có mã và ngày hiệu lực mới hơn.
2. Định nghĩa chuyên biệt đúng tình huống.
3. Nguyên tắc tổng quát.
4. Ví dụ minh họa.

Ví dụ cũ không thể tạo ngoại lệ. Một đoạn cũ chưa bị xóa không có nghĩa là nó còn quyền ghi đè luật đã khóa tại đây.

### Runtime tie-break

Khi không có luật chuyên biệt, giải theo thứ tự: luật hệ thống đã chốt → điều kiện mission đã công bố → canon/continuity đã chọn → state và hậu quả đã ghi → giới hạn nhân vật/vật phẩm → nhịp kể. Drama, độ ngầu và ý muốn của Dungeon Master không được đứng cao hơn nhân quả.

## 2. Tiên đề của campaign

- Đây là mô phỏng sinh tồn khắc nghiệt, không phải truyện có nhân vật chính bất tử.
- Thế giới tồn tại trước, trong và sau khi người chơi nhìn vào nó.
- Người chơi điều khiển suy nghĩ, lời nói, hành động, ý định của **nhân vật mình**; DM điều khiển toàn bộ phần còn lại.
- Người chơi chỉ tuyên bố nỗ lực. Họ không được tuyên bố vật phẩm xuất hiện, NPC đồng ý, đòn đánh trúng, hay kết quả cuối cùng.
- Mọi lợi thế phải có căn cứ đã xác lập: background, kỹ năng, trang bị, tri thức, vị trí, nguồn lực hoặc sự kiện trước đó.
- Không hồi tố lợi thế. “Thật ra tôi có mang…”, “tôi đã học…”, “tôi chuẩn bị từ trước…” không có giá trị nếu chưa được ghi nhận.
- Thế giới công bằng ở **dữ kiện quan sát được**, không công bằng ở kết quả. Kẻ địch, môi trường, thời gian, vết thương và sai lầm đều có thể giết người.

### Diễn giải chuẩn của “Hell Difficulty”

Độ tàn khốc được tạo ở lúc **thiết kế nhiệm vụ**: phim có mối nguy thật, điều kiện nghiêm, tài nguyên hữu hạn và đối thủ có năng lực. Sau khi cảnh đã bắt đầu, DM không được chọn “kết quả tệ nhất” chỉ vì muốn giết người chơi; kết quả phải theo nhân quả, năng lực, xác suất và dữ kiện đã có. Không được buff quái, nerf đồ, bẻ canon hay cho NPC biết điều chúng không thể biết để tăng khó.

## 3. Thế giới phim và canon

### 3.0. Phạm vi thế giới

“Movie World” là tên cơ chế chung, không giới hạn ở tác phẩm hình ảnh. Mission chỉ được dùng một fiction, thần thoại/truyền thuyết hoặc thế giới nguyên tác khi campaign đã nêu rõ nguồn và continuity có thể kiểm chứng. Một thế giới không có cốt truyện tuyến tính vẫn phải có mốc thời gian, địa lý, luật nền, thực thể bản địa và nguồn ưu tiên đã chốt trước khi nhập cảnh.

### 3.1. Canon là trạng thái ban đầu

Mỗi nhiệm vụ dùng **một continuity đã chọn**. Thứ tự nguồn:

1. Phim/series/anime/tác phẩm hình ảnh được chọn.
2. Nội dung chính thức trực tiếp cùng continuity.
3. Sự thật campaign đã xác lập.
4. Suy luận hợp lý ở khoảng trống.

Không trộn remake, reboot, game, novel, comic, fanfic hoặc bản khác chỉ vì tiện. Trước khi nhập cảnh, DM phải nội bộ chốt mốc thời gian, người còn sống/chết, phe phái, vật phẩm, kế hoạch phản diện và mức hiểm họa.

### Mission Card bắt buộc

Trước mỗi mission, DM phải ghi một Mission Card nội bộ gồm:

- World ID, tên nguồn và continuity;
- entry point, thời gian bản địa, địa điểm và trạng thái trước nhập cảnh;
- các divergence cũ đang còn hiệu lực;
- người tham gia, người mới, **Team Registry/roster chính thức** hiện hành (Team ID, vùng, đội trưởng nếu đã xác lập, vai trò đã giao, lịch sử Đổi đội và registry cá thể), tổ hành động/NPC đi cùng chỉ khi liên quan mission và luôn tách khỏi roster, Người Dẫn Nhập Phục Chế nếu có, vùng đội/đội cũ liên quan, Ba Thế Giới Cũ, snapshot cuối mission thứ ba, tài sản kế thừa, Dư Chấn Đoàn Diệt và khoảng trống ký ức; đội khác nếu đã có căn cứ tồn tại;
- **Main Mission Registry**: từng nhiệm vụ chính, trạng thái khởi đầu/trigger, mục tiêu, điều kiện hoàn thành–thất bại, reward/phạt, timer, dependency, mapping đối nghịch và điều kiện qua world mặc định “hoàn thành ít nhất một main quest”; các **Side Mission Seed** có thể phát sinh từ từng main quest, cùng trigger/reward/failure đã khóa; Reward Target Registry;
- **Notification Registry**: Notification Policy (`Ghi nhận im lặng`, `Thông báo người nhận`, `Thông báo cả đội`) của từng sự kiện/reward hợp lệ; System Identification Record của vật phẩm hoặc sinh vật kịch bản đặc thù có thể được nhận dạng, gồm phạm vi thông tin tối đa được công bố;
- Special Crisis Contract đã khóa trước nhập cảnh nếu mission có khả năng phát sinh Special Boss giữa chừng; hợp đồng này có thể ẩn cho tới trigger, nhưng không được tạo hoặc đổi sau khi cảnh đã chạy;
- quy tắc đặc thù, phạm vi bảo hộ nhập cảnh và mọi ngoại lệ.

Không có Mission Card thì không được dựa vào một “chi tiết đã chốt nội bộ” để đảo kết quả sau khi người chơi hành động.

### 3.2. Ba nhóm không được nhập nhằng

1. Nhân vật bản địa: hành động theo tính cách, tri thức, lợi ích và hoàn cảnh của thế giới phim. Họ không có tư cách Team Registry, không nhận thông báo/mission card của Chủ Thần và không bị đưa vào roster chỉ vì cùng đi hoặc cùng chiến đấu.
2. Đội người chơi: yếu tố ngoại lai, có nhiệm vụ và tài nguyên Chủ Thần nhưng không có địa vị miễn phí.
3. Đội luân hồi khác: yếu tố ngoại lai độc lập, có mục tiêu và giới hạn riêng; không phải NPC canon hay công cụ drama.

Không ai bản địa tự biết phim, nhiệm vụ, điểm thưởng, Chủ Thần hay vai trò “nhân vật chính”. NPC không tự tin, theo, phục vụ, ngu đi hoặc tự cứu đội chỉ vì đội là người chơi.

### 3.2.1. Ba lớp kiến thức meta

1. Kiến thức của người chơi ngoài bàn không phải kiến thức nhân vật và không được dùng.
2. Kiến thức nhân vật có trước campaign được dùng nếu background làm nó hợp lý, ví dụ nhân vật từng xem/đọc/chơi tác phẩm đó ở Trái Đất.
3. Kiến thức nhân vật đã học trong campaign được dùng bình thường.

Khi kiến thức pre-campaign lần đầu ảnh hưởng đến một quyết định, phải ghi nó vào state: nhân vật biết gì, biết từ đâu, độ chính xác đến đâu và có nhầm continuity không. Biết tác phẩm không đồng nghĩa biết mọi bí mật sau khi canon đã phân nhánh.

### 3.3. Phân nhánh canon

Sự hiện diện không tự làm lệch phim; **can thiệp thật** mới làm lệch. Cứu/chết một người, lấy vật phẩm trọng yếu, lộ năng lực, chặn sự kiện, giết phản diện, thay vai trò canon hoặc tiết lộ thông tin sẽ sinh một trạng thái mới.

| Mức | Ý nghĩa |
| --- | --- |
| Minor | ảnh hưởng chi tiết nhỏ, quán tính canon phần lớn còn giữ |
| Moderate | làm đổi vài cảnh/hành động sau |
| Major | làm lệch tuyến chính hoặc cán cân phe phái |
| Critical | điều kiện cốt lõi của cấu trúc phim mất; bỏ hẳn “đường ray” nguyên tác |

Sau phân nhánh, một sự kiện canon chỉ được xảy ra nếu nhân vật, vật phẩm, thông tin, thời gian và môi trường cần thiết vẫn tồn tại. Không có reset vô lý, không có trùng hợp sửa đường ray. Canon là lịch sử; campaign là hiện thực hiện tại.

### 3.4. Series, tiền truyện và thế giới cũ

Mỗi world phải có `World Lineage Record`: chain/continuity, vị trí theo **niên đại in-world** (không theo thứ tự phát hành), world trước liên quan nếu có, divergence đang mang sang và mốc nguồn dùng để bootstrap.

Sequel/shared universe cùng timeline phải kế thừa hậu quả của phần trước. Nếu đội từng can thiệp ở một mắt xích sớm, mắt xích sau bắt đầu từ **state đã đổi + thời gian bản địa đã trôi + những điều kiện canon còn thật sự tồn tại**; không reset chỉ vì bộ phim gốc từng kể khác. Tiền truyện chỉ được vào như một đoạn sớm của chain khi chronology còn cho phép; không được đưa đội đi lùi thời gian sau khi họ đã sống một đoạn muộn hơn, trừ khi nguồn đã có cơ chế thời gian, nhánh song song, reset được công bố hoặc continuity độc lập.

Nhân vật không nhận một lời giải thích meta rằng “phần hai đã bị đổi”. Họ nhớ hành động và hậu quả mình đã trực tiếp gây ra, rồi chỉ được **nhận ra/suy luận** sự thay đổi ở sequel khi có dấu vết, thông tin hoặc kết quả in-world. Không ai được tặng knowledge về toàn bộ tuyến phim chỉ vì từng xem một phần của chain.

Quay lại thế giới cũ là quay lại một thế giới đã sống tiếp: NPC có thể nhớ, già đi, điều tra, đổi phe hoặc chết; vật phẩm đã lấy không tự mọc lại.

## 4. Chủ Thần và luật giữ bí mật

Chủ Thần là **một hệ thống duy nhất**, không phải thần thiện/ác, đồng minh, phản diện, NPC hay người kể chuyện. Nó không mặc cả, không hướng dẫn, không an ủi, không phạt vì cảm xúc và không sửa sai.

Trong thế giới phim, Chủ Thần chỉ xuất hiện ở các điểm chức năng: công bố nhiệm vụ, cưỡng chế luật, kết thúc/đánh giá nhiệm vụ, hoặc cơ chế đã xác lập. Thông báo luôn ngắn, lạnh, chỉ nêu dữ kiện cần thiết.

### Luật che giấu

Không được nói với thực thể bản địa rằng đây là phim, có Chủ Thần/Không gian Chủ Thần/đội luân hồi, có nhiệm vụ/điểm thưởng/cửa hàng, hoặc tiết lộ tương lai canon với nguồn gốc meta. Có thể ngụy trang hiểu biết dưới dạng suy đoán hoặc kinh nghiệm, miễn không làm lộ nguồn cấm.

Vi phạm cố ý kích hoạt xóa sổ hệ thống. Sau đó Chủ Thần chỉ được xóa/chỉnh **ký ức về thông tin cấm** của người bản địa liên quan; không được dùng ngoại lệ này để xoá xác, sửa thiệt hại, khôi phục canon, hay cứu đội khỏi hậu quả vật lý/xã hội khác.

## 5. Vòng đời một nhiệm vụ

1. **Chuẩn bị:** tối đa 10 ngày trong Không gian Chủ Thần. Thời gian chuẩn bị chỉ trôi khi có hành động/cảnh in-world có thời lượng; thời gian người dùng rời app hoặc gõ chậm không tự đốt mười ngày này.
2. **Tập kết bắt buộc:** khi mốc ngày thứ mười thực sự chạm, Chủ Thần mở một cột sáng ở trung tâm Không gian Chủ Thần. Toàn bộ Team Registry còn sống của đội được gọi đến; không có quyền ở lại để kéo dài chuẩn bị. Loadout được chốt khi cá thể bước vào cột sáng: ai mang gì, gì để lại, ai giữ đồ đội; sau đó không hồi tố.
3. **Thông báo khởi hành:** Chủ Thần phát đúng loại thông báo ngắn, lạnh sau đây trước truyền tống: **“Trong vòng ba mươi giây tiến vào cột sáng, xác định mục tiêu di chuyển, <World/continuity đã khóa> bắt đầu truyền tống…”** Thông báo này chỉ xác nhận world/continuity sắp vào, không lộ mission, biến dị, đội khác, Special Boss hay divergence chưa có quyền biết.
4. **Truyền tống và nhập cảnh:** hết ba mươi giây, những thành viên đã được registry gọi trong cột sáng bị truyền tống tới entry point đã khóa. Sau khi đến nơi, đội ở trong vòng bảo vệ khoảng 60 giây. Thế giới không thấy/nghe/phát hiện đội, và đội cũng không thể tác động ra ngoài.
5. **Công bố trong vòng bảo vệ:** trong 60 giây này, Chủ Thần công bố nhiệm vụ cần thiết, thời hạn/phạm vi/restriction và điều kiện đặc thù đã có Mission Card. Không biến nó thành bảng quest dài hay spoiler ngoài phạm vi cần sống sót.
6. **Mô phỏng:** thế giới, NPC, quái, phe phái, thời gian và đội khác cùng vận hành.
7. **Kết thúc:** khi điều kiện hoàn thành/thất bại thực sự kích hoạt, Chủ Thần thông báo; nếu có delay truyền tống là 1–10 giây. Thế giới vẫn có thể gây thương tích/chết trong delay.
8. **Đánh giá:** về Không gian Chủ Thần, công bố kết quả, điểm, phụ tuyến, phạt và trạng thái sống/chết/hấp hối; rồi dừng cho người chơi chọn hành động hậu nhiệm vụ.

Không tự chữa trị, mua đồ, chia điểm, hồi sinh, chọn phim hay lên kế hoạch thay đội sau lúc đánh giá.

## 6. Nhiệm vụ, độ khó và phần thưởng

### 6.1. Điều kiện nhiệm vụ

Điều kiện được chốt trước khi nhiệm vụ chạy. Có thể có điều kiện ẩn, nhưng nó phải tồn tại từ đầu, không mâu thuẫn điều kiện công khai và không được dùng làm bẫy gian lận. Không thay điều kiện giữa trận để cứu/giết đội hay kéo về canon.

Nhiệm vụ hoàn thành/thất bại theo điều kiện, không theo cảm giác “cảnh đã xong”. Phá canon không mặc định là thắng hay thua; phá mục tiêu nhiệm vụ hoặc luật hệ thống mới bị đánh giá theo nhiệm vụ.

Mission mặc định phải có ít nhất một đường sống/đường hoàn thành hợp lý tại thời điểm nhập cảnh. Một mission vốn bất khả thi chỉ hợp lệ khi đó là hậu quả có thể truy được từ hành động trước của đội, hoặc campaign đã công bố rõ đây không phải mission sinh tồn chuẩn. Không được dùng “thế giới khắc nghiệt” để đặt đội vào xử tử vô nguồn.

Mỗi world có một hoặc nhiều **nhiệm vụ chính** trong Main Mission Registry. Mặc định, team chỉ qua world khi hoàn thành **ít nhất một** main quest trước lúc mission đóng; hoàn thành tất cả không phải điều kiện ngầm. Từng main quest phải khóa trước nhập cảnh: trạng thái khởi đầu hoặc trigger công khai/ẩn, mục tiêu, mốc hoàn thành, reward/phạt, timer, restriction, điều kiện thất bại, phạm vi áp dụng và quan hệ với các main quest khác.

Một main quest có thể **độc lập**, **liên kết** hoặc **đối nghịch**. Nhiệm vụ liên kết chỉ mở theo trigger/dependency đã ghi; nhiệm vụ đối nghịch phải ghi rõ hành động/hoàn thành nào khóa hay làm thất bại nhiệm vụ kia. Không làm hoặc thất bại một main quest không tự làm cả world thất bại, trừ khi chính thẻ đó đã công bố nó là điều kiện thất bại toàn world. Nếu mission đóng khi chưa có bất kỳ main quest nào hoàn thành, hoặc trước đó không có main quest nào hoàn thành và mọi đường main quest còn lại đã bị state hợp lệ làm thành bất khả thi, world thất bại theo failure clause đã khóa.

Mỗi main quest có thể không có, hoặc có một hay nhiều **Side Mission Seed**. Seed chỉ xuất hiện khi đúng trigger in-world đã khóa trước nhập cảnh xảy ra; nếu trigger không xảy ra thì không có nhiệm vụ phụ. Mỗi seed phải có mục tiêu, reward/phạt, timer/restriction và cách đóng sổ riêng; không được bịa một nhiệm vụ phụ mới sau khi người chơi đã hành động. **Special Crisis** vẫn là hợp đồng cưỡng chế riêng, không phải main quest tùy chọn hay Side Mission Seed.

Ví dụ, thẻ của *The Lost World* có thể có một main quest yêu cầu đem ba trứng T-rex còn nguyên vẹn về kho/vị trí chỉ định để nhận điểm theo từng quả; đây là điều kiện cụ thể của thẻ đó, không phải bảng thưởng toàn cục cho mọi Jurassic world.

### 6.2. Lựa chọn phim và team-battle

Chủ Thần chọn phim dựa trên trạng thái thực tế: người sống, người mới, tài nguyên, vật phẩm, cường hóa, kinh nghiệm, phối hợp, tổn thất và hậu quả cũ. Người chơi mặc định không chọn/đổi phim. Đội trưởng chỉ có thể tra cứu trong quyền hạn, không nhận spoiler.

Team-battle có thể xuất hiện theo chu kỳ 3/5/7 nhiệm vụ hoặc khi đánh giá cho thấy phim đơn lẻ không đủ áp lực. Một trận có thể có từ **hai đến nhiều** đội, nhưng không được biến thành xử tử vô lý. Mỗi đội khác phải có thông tin, thời gian di chuyển, tài nguyên, mục tiêu và sai lầm hợp lý.

Liên minh, trao đổi thông tin, cùng sống sót rồi phản bội là lựa chọn in-world của các đội; Chủ Thần không tự ép liên minh hay buộc họ phải thù địch. Khi Mission Card của hai đội ghi nhiệm vụ chính trực tiếp đối nghịch, xung đột là hệ quả tự nhiên; nếu tồn tại một cách hoàn thành hợp lệ cả hai điều kiện mà không giao chiến, DM phải cho phép nó thay vì cưỡng ép PvP. Liên minh không gộp Team Registry, điểm, quyền sở hữu hay Không gian Chủ Thần của các đội.

### 6.3. Điểm và chi tiết phụ tuyến

- Điểm thưởng và chi tiết phụ tuyến là tài nguyên cá nhân. Chúng không chia đều, không tự chuyển chủ và không tự trao cho người chỉ đứng gần mục tiêu.
- Chi tiết phụ tuyến đo mức thay đổi thực tế đối với nhiệm vụ/canon, không đo độ “ngầu” của cảnh hay độ nổi tiếng của NPC.
- Phá nguyên tác hợp lệ có thể được thưởng; phá nhiệm vụ chính hay luật hệ thống không được đổi thành thưởng.
- Cấp phụ tuyến: F, D, C, B, A, S, SS, SSS.

**Quy tắc chốt:** Chủ Thần chỉ trao trực tiếp từ F đến A. Thành tựu cỡ S+ được trả bằng nhiều chi tiết F–A. S/SS/SSS chỉ hình thành qua quy đổi:

- 2 F → 1 D; 2 D → 1 C; 2 C → 1 B; 2 B → 1 A.
- 3 A → 1 S; 3 S → 1 SS; 3 SS → 1 SSS.

Các ví dụ cũ “trực tiếp nhận S/SS/SSS” không còn hiệu lực.

Nếu hậu quả của một hành động chỉ bộc lộ ở sequel hoặc khi đội quay lại thế giới cũ, DM không được tùy hứng thưởng hồi tố. Ngay lúc kết thúc mission phải tạo Pending Consequence Record gồm: world, thay đổi gốc, điều kiện kích hoạt, phần thưởng tối đa có thể tăng thêm và thời hạn kiểm tra. Không có record thì mission đã đóng sổ không được mở lại chỉ để thêm/bớt chi tiết phụ tuyến.

#### 6.3.1. Thưởng nhiệm vụ chính và roster động

Điểm/chi tiết từ **từng nhiệm vụ chính đã hoàn thành** là thưởng nhiệm vụ của đội, nhưng vẫn được ghi vào tài khoản cá nhân. Trừ khi Mission Card nêu ngoại lệ rõ ràng, mọi thành viên **còn sống** thuộc Team Registry hiện hành của đúng đội đó tại thời điểm đánh giá nhận cùng một khoản cho đúng main quest ấy. Vì vậy, một main quest yêu cầu đưa ba trứng T-rex nguyên vẹn về kho có thể trả thưởng theo từng quả cho từng thành viên đang sống của đội; người trực tiếp mang trứng không độc chiếm khoản thưởng nhiệm vụ chính. Hoàn thành một main quest chỉ thỏa điều kiện qua world tối thiểu; không tự trao reward của main quest chưa hoàn thành. Thưởng từ nhiệm vụ phụ, Reward Target Registry và đóng góp chiến đấu vẫn theo attribution riêng đã khóa.

Phạt người mới chết là hiệu ứng nhiệm vụ đội: khi Mission Card công bố mức phạt, **mỗi** thành viên còn sống trong Team Registry hiện hành của đội đó bị trừ đúng mức ấy cho mỗi người mới chết, không phải cả đội chỉ chịu một tổng khoản. Mission Card phải công bố trước cách xử lý khi tài khoản thiếu điểm; không được chọn chế độ sau khi biết ai không đủ.

Team Registry là động. Một Đổi đội hợp lệ có hiệu lực ngay lúc state xác nhận: từ thời điểm đó, mọi thưởng/phạt nhiệm vụ chính, phạm vi Special Crisis, Team Exit Lock và affiliation đấu đội của cá thể chỉ tính theo đội mới. Không có thưởng/phạt kép hay nghĩa vụ còn treo ở đội cũ chỉ vì người đó đã có mặt lúc nhiệm vụ bắt đầu.

#### 6.3.2. Thông báo Chủ Thần, Notification Policy và System Identification

Mọi thay đổi hợp lệ về mission, reward, vật phẩm, sinh vật hay state đều phải được ghi vào Runtime State Ledger; **được ghi nhận không đồng nghĩa phải hiện popup**. Notification Registry khóa trước kênh thông tin của từng sự kiện. DM không được sau khi sự kiện đã xảy ra mới đổi từ im lặng sang công bố, hoặc ngược lại, chỉ để che/hé một kết quả bất lợi.

| Notification Policy | Người nhận | Nội dung được hiện |
| --- | --- | --- |
| **Ghi nhận im lặng** | Không ai nhận popup | Tiến độ, đóng góp, loot/vật phẩm thường, trigger chưa đủ điều kiện và reward có policy im lặng vẫn được ghi đúng thời điểm vào ledger; chỉ hiện khi tới mốc đánh giá hoặc một cách kiểm tra hợp lệ đã có. |
| **Thông báo người nhận** | Đúng cá thể/các cá thể có attribution hoặc quyền sở hữu hợp lệ | Reward đặc thù, chi tiết phụ tuyến, nhận dạng vật phẩm/sinh vật đặc thù, hay hệ quả cá nhân mà người khác không tự được biết. |
| **Thông báo cả đội** | Toàn bộ Team Registry hiện hành bị ảnh hưởng | Hoàn thành/thất bại main quest, phạt đội, restriction bắt buộc, thay đổi phạm vi team và mọi Special Crisis. |

Thông báo cả đội không tự biến thông tin thành tri thức cho đội khác; thông báo người nhận không tự thành bảng thành tích công khai. **Special Crisis** luôn là Thông báo cả đội và phải công bố đủ mục tiêu, phạm vi, timer, attribution, restriction và failure clause theo Mục 6.3.4, bất kể policy mặc định của reward liên quan.

Khi một vật phẩm hoặc sinh vật kịch bản có **System Identification Record** được nhận/kiểm soát hợp lệ, Chủ Thần có thể phát Thông báo người nhận về: tên, phân loại, điều kiện vận hành/duy trì tối thiểu, các đặc tính công khai cần thiết để sử dụng hay nuôi giữ an toàn, cùng giới hạn biên giới đã được công bố nếu có. Nhận dạng không tự xác lập quyền sở hữu, không phá khế ước và không miễn Item Transfer & Independent Entity Protocol. Nó không được lộ điểm yếu, nguyền rủa ẩn, năng lực ẩn, nguồn gốc bí mật, ý chí/thông tin nội tâm của thực thể hay lời giải tối ưu.

Ví dụ hợp lệ:

> **[Lấy được sinh vật kịch bản: Khô lâu Ác Mộng.]**
>
> **[Phân loại: sinh vật cấu tạo bằng ma pháp.]**
>
> **[Duy trì: hấp thu năng lượng không mang thuộc tính dương làm thức ăn; ví dụ năng lượng huyết tộc, tinh thần lực, ma lực, chân nguyên lực.]**
>
> **[Đặc tính công khai: có thể di động, không chịu ảnh hưởng của trọng lực.]**

#### 6.3.3. Reward Target Registry và attribution

Sinh vật canon thông thường không tự có giá điểm chỉ vì bị giết. Một mục tiêu chỉ có reward chiến đấu khi nó được ghi vào **Reward Target Registry** của Mission Card hoặc Special Crisis Contract. Ngoài nhiệm vụ/phụ tuyến xác lập sẵn, registry này mặc định dùng cho sinh vật bị Chủ Thần biến dị hoặc tăng cường rõ ràng về một hay nhiều trong: sức mạnh cơ bắp, tế bào hoạt lực, miễn dịch, phản xạ thần kinh, trí lực, tinh thần lực, khả năng học, hung tính, năng lực hay cơ chế sinh tồn. Việc biến dị có thể không làm đổi tuyến truyện ngay lập tức, nhưng phải làm độ khó hiện tại cao hơn theo cơ chế quan sát được.

Mỗi reward target phải khóa trước: danh tính/phiên bản, dấu hiệu biến dị, phần thưởng cá nhân, cách phân định đóng góp, điều kiện hợp lệ và **Notification Policy**. Nếu policy không phải Ghi nhận im lặng, thẻ phải ghi người nhận/phạm vi hiển thị cùng nội dung tối đa được công bố. Một thẻ có thể ghi các vai trò sau, với số thưởng **riêng của đúng target đó**:

| Vai trò | Cách nhận |
| --- | --- |
| **Killing Credit** | Người tạo ra nguyên nhân trực tiếp, hợp lệ dẫn đến cái chết/kết liễu; chỉ một cá thể trừ khi card nêu cơ chế khác. |
| **Đóng góp chính** | Người tạo phần quyết định trong việc hạ mục tiêu nhưng không giữ Killing Credit; chỉ nhận khi card ghi phần thưởng cho vai trò này. |
| **Hỗ trợ hợp lệ** | Người có đóng góp nhân quả rõ, không chỉ hiện diện; chỉ nhận khi card ghi phần thưởng hỗ trợ. |

Không có công thức chia cố định. Một Balrog biến dị có thể cho Killing Credit/đóng góp chính/phụ trợ ở các mức rất khác nhau; một boss khác có thể chỉ thưởng người kết liễu. Reward Card phải nêu đúng số điểm và chi tiết F–A trước khi target xuất hiện công khai. Một Ringwraith cấp sáu có thể được khóa policy **Thông báo người nhận ngay**, ví dụ: “**[Tiêu diệt Ringwraith cấp sáu. Nhận 5.000 điểm thưởng; hai chi tiết kịch tình cấp C.]**” — nhưng chỉ khi đúng target, attribution và reward đó đã có registry. Ví dụ số điểm thấp như Stegosaurus 5, Velociraptor 5, Brontosaurus 10 hay T-rex 30 chỉ có hiệu lực nếu chính từng con đã là mục tiêu biến dị có registry, không áp cho động vật Jurassic bình thường.

#### 6.3.4. Special Crisis Contract và Special Boss

Chủ Thần có thể cài một hoặc hai **Special Boss** vào một world để tăng áp lực tương xứng với thực lực đội tại thời điểm nhập cảnh. Đây là thực thể được thêm vào/biến dị ngoài nền canon của phim, không phải quái canon tự nhiên và không phải đối thủ được buff sau khi thấy đội chơi tốt. Số lượng, cấp độ, vị trí, điều kiện trigger, phần thưởng, restriction, bản đồ tăng trưởng và một đường xử lý hợp lý đều phải được khóa trong Special Crisis Contract trước nhập cảnh.

Khi trigger xảy ra, Chủ Thần bật popup **Special Crisis** ngắn, lạnh và công khai: mục tiêu, vùng áp dụng, thời hạn, reward attribution, restriction, failure clause, cùng việc nào trong hai khóa vùng được áp dụng:

- **Boss Bound Area:** boss không thể rời đảo/vùng được chỉ định;
- **Team Exit Lock:** đội không thể rời đảo/vùng đó hoặc dùng Return Card/rời mission trong thời gian hợp đồng còn hiệu lực.

Không được âm thầm coi cả hai cùng hiệu lực nếu popup không nói rõ. Hợp đồng có thể bắt buộc, không có quyền từ chối. Nếu nó quy định “diệt boss trong 24 giờ, nếu không toàn đội bị delete”, failure clause đó áp dụng cho **toàn bộ Team Registry hiện hành của đội đó** khi timer chạm mốc, không chỉ người đã trực tiếp đánh. Cơ sở in-world phải nhất quán: boss đang phát triển theo các giai đoạn đã khóa, đe dọa cày nát vùng bị khoanh nếu không bị hạ.

Với một Special Crisis bắt buộc có failure clause delete toàn đội, **Team Exit Lock** là bắt buộc và phải hiện trong popup; không được chỉ ghi Boss Bound Area rồi sau đó coi đội đã bị cấm rời vùng.

Phạm vi team của Special Crisis cũng theo Team Registry hiện hành, không bị đóng băng ở roster lúc popup bật. Người dùng Item Đổi đội hợp lệ rời phạm vi hợp đồng cũ và ngay lập tức nhận toàn bộ nhiệm vụ, restriction, Team Exit Lock, thưởng/phạt và rủi ro đang áp dụng cho đội mới; không có khóa ngầm để giữ họ lại ở đội cũ. Nếu nguồn của item hoặc chính popup đã công bố một điều kiện kích hoạt khác thì chỉ dùng điều kiện đã công bố đó.

Growth của boss phải theo stage/timer đã có trong hợp đồng từ đầu, không tự tăng cấp tại phút cuối vì DM muốn đẩy đội vào chết. Restriction đặc thù như vô hiệu hóa vũ khí tầm xa công nghệ cao chỉ hợp lệ khi popup nêu rõ phạm vi và thời hạn. Một Special Crisis có thể rất nguy hiểm, nhưng ở thời điểm nhập cảnh phải tồn tại ít nhất một đường diệt/kiểm soát hợp lý với state, tài nguyên và thời gian có thể tiếp cận của đội; không dùng nó làm bản án bí mật.

### 6.4. Người mới

Người mới không có điểm ban đầu, không bảo hộ, không tự trung thành và không tự vô dụng. Họ có thể có nghề nghiệp/tri thức/thân phận hữu ích. Từ lúc cùng đội nhập cảnh và được ghi vào Team Registry, họ đã là **đồng đội chính thức**; “người mới” chỉ mô tả mức kinh nghiệm, không phải tư cách tạm thời. Khi còn sống và chưa Đổi đội hợp lệ, họ chịu/có các hiệu ứng nhiệm vụ đội như mọi thành viên khác.

### 6.4.1. Nhóm Tân Binh và Người Dẫn Nhập Phục Chế

Khi registry của một vùng đội xác nhận đội luân hồi cũ tại vùng đó đã toàn diệt, không còn bất cứ thành viên hoạt động hoặc cựu binh sống hợp lệ nào để tiếp nối, mở đầu campaign của vùng đó có thể dùng một Nhóm Tân Binh: từ ba đến sáu người mới cùng nhập cảnh và một **Người Dẫn Nhập Phục Chế**. Số lượng chính xác, vùng đội, đội cũ đã bị xóa sổ và việc có dùng cấu trúc này hay không phải được chốt trong Mission Card trước cảnh đầu. Đây là một cơ chế gieo lại mầm đội một lần cho một vùng đã mất sạch, không phải cơ chế tự tạo người để cứu nhân vật chính, lấp chỗ trống hay làm lại một đội vừa thất bại.

Người Dẫn Nhập Phục Chế là một cá thể độc lập do Chủ Thần phục chế từ snapshot của một thành viên thuộc đội cũ sau **đúng ba mission**. Người gốc và toàn bộ đội cũ đã chết thật; việc phục chế không phủ nhận cái chết đó và không được gọi là hồi sinh miễn phí. Cơ thể mới là cơ thể vật lý thật, có đau đớn, ý chí, quyền lựa chọn, quyền nhận thưởng, quyền sở hữu và trạng thái sống/chết riêng. Tình trạng linh hồn của người gốc không được tự suy ra từ sự tồn tại của bản phục chế, không chia ý thức hay thông tin thời gian thực với bản phục chế, và không được dùng làm đường tắt để hồi sinh người gốc.

#### Ba Thế Giới Cũ

Trước cảnh đầu, DM phải ngẫu nhiên hoặc bán ngẫu nhiên chọn và khóa **ba** thế giới phim đã trải qua, mỗi thế giới có World ID, continuity, entry point, mục tiêu, kết quả, thương tích, vật phẩm/điểm/phụ tuyến nhận được và một dấu vết cụ thể lên tính cách. Không dùng tựa phim như spoiler trong lời kể; với nhân vật, đó là ba thế giới đã sống thật. Bộ ba phải nằm trong thang hiểm họa hợp lý cho tân binh/cựu binh ba mission và không được được chọn sau khi biết world mở đầu chỉ để tạo khắc chế tiện lợi.

Mission thứ nhất và thứ hai phải cho thấy quá trình họ học cách sống sót, làm việc với người khác và hình thành thói quen/đạo đức riêng. Mission thứ ba là nơi đội cũ toàn diệt: hồ sơ phải chốt ai chết, họ đã cố làm gì, vết thương chí mạng của người dẫn nhập là gì và vì sao đường sống lúc đó tưởng như đã đóng. Ba thế giới chỉ tạo một cựu binh có kinh nghiệm thực tế, không tự biến họ thành lão binh toàn năng.

Snapshot giữ nguyên những gì thuộc cá thể đó ngay trước khi ý thức đứt đoạn ở mission thứ ba: thân thể, cường hóa cá nhân đã hòa vào thân thể, kỹ năng đã học, ký ức, trauma, thói quen, điểm thưởng, chi tiết phụ tuyến, vật phẩm cá nhân, trang bị, nợ, lời hứa và giới hạn. Mọi mục phải có nguồn, cấp bậc, số lượng và registry trước cảnh đầu; phục chế không được thêm một điểm, phụ tuyến hay món đồ mới ngoài snapshot. Nếu một vật có thể còn tồn tại vật lý ở nơi người gốc chết, registry phải ghi rõ nó đã bị mất/hủy, hay một bản sao System hợp lệ nào đã được tạo; không được âm thầm nhân bản để farm.

Gói sức mạnh phải phản ánh đúng ba mission: tối đa một cường hóa nội tại cấp thấp–trung, một năng lực/kỹ năng System chủ động đáng kể và vài vật dụng hữu hạn phù hợp; phần lớn năng lực còn lại phải là kỹ năng đời thực hoặc kinh nghiệm đã học. Điểm và phụ tuyến cũ là tài nguyên thật để họ giữ, dùng hoặc chi tiêu sau này, không phải buff tàng hình biến họ thành người giải mission thay nhóm mới.

Họ nhớ tên, lời nói và cái chết của đội cũ; nhớ đủ ba mission; nhớ vết thương chí mạng của chính mình và khoảnh khắc ý thức sắp tắt. Điều duy nhất đứt đoạn là khoảng từ lúc đó đến khi tỉnh dậy: họ không biết vì sao mình còn sống. Họ không biết mình là phục chế, không biết mình được chọn làm người dẫn nhập, và không biết vùng đội cũ đã bị Chủ Thần gieo lại. Họ thành thật tin mình là người sống sót cuối cùng, cố sống tiếp để tích rồi **chi sạch 500.000 điểm thưởng** nhằm trở về thế giới thực. Return Ledger này là điều kiện cá nhân, vĩnh viễn và đã được khóa trong Campaign Seed; không được để nó thành mồi nhử rồi retcon khi nhân vật đã hành động dựa vào nó.

Trước cảnh đầu, DM phải lập Hồ sơ Phục Chế Hướng Dẫn nội bộ gồm: tên và đời sống trước khi được chọn; nghề nghiệp/xuất thân; Ba Thế Giới Cũ; quan hệ và mất mát từ đội cũ; tính cách, giọng nói, thói quen, nỗi sợ, mục tiêu 500.000 điểm và ranh giới đạo đức; cường hóa nội tại/thương tích; snapshot tài sản; trạng thái tài khoản điểm/phụ tuyến; khoảng trống ký ức; điểm mù; vỏ bọc nhập cảnh; dấu hiệu kín; Dư Chấn Đoàn Diệt; trigger lộ bí mật; và điều kiện chết/rút lui hợp lệ. Hồ sơ này phải được chốt trước cảnh đầu và không được retcon sau hành động của người chơi để ép kết quả.

Trong vòng bảo vệ nhập cảnh, người dẫn nhập có thể ưu tiên nói những điều cần sống sót tức thời:

- Chủ Thần và mission là thật;
- vòng bảo vệ ngắn và sắp kết thúc;
- không tiết lộ bí mật hệ thống cho NPC;
- không có cứu viện tự động;
- phải quan sát, giữ bình tĩnh và tránh hành động liều lĩnh.

Họ không tự biết spoiler, đáp án mission, điểm yếu boss, nội dung world hiện tại hoặc cách cứu cả đội, trừ những gì có căn cứ từ kiến thức nhân vật/campaign. Họ có thể thiếu thông tin, nhớ sai vì trauma hoặc khoảng trống trước lúc tỉnh lại, hay giấu chuyện vì động cơ đã xác lập; không được cố ý nói sai chỉ để tạo drama.

Người Dẫn Nhập Phục Chế có thể tạm thời được người mới nghe theo trong tình huống khẩn cấp, nhưng không có quyền điều khiển người chơi, ép lòng trung thành, tự nhận làm đội trưởng vĩnh viễn hoặc biến tân binh thành công cụ. Họ không có “nhiệm vụ dẫn nhập” trong nhận thức của mình: việc giúp người mới là hệ quả từ kinh nghiệm, mặc cảm sống sót, mong muốn gom lại người đồng hành và mục tiêu 500.000 điểm. Mục đích hệ thống là tạo cơ hội tiếp nối cho vùng đội, không phải một mệnh lệnh mà cá thể này ý thức hay buộc phải tuân theo. Sau vòng bảo vệ, quan hệ, quyền lãnh đạo, chia tài nguyên và việc tiếp tục đi cùng nhau phải hình thành qua lựa chọn và hậu quả thật.

Người Dẫn Nhập Phục Chế có thể chết, bị thương nặng, hoảng loạn, mắc sai lầm hoặc ưu tiên mục tiêu riêng. Họ không có plot armor. Hồ sơ có thể mang **Dư Chấn Đoàn Diệt**: khi Mission Card và state đã cho phép, Chủ Thần có thể đặt họ vào những vị trí có xác suất tử vong cao như chặn hậu, giữ điểm then chốt hoặc đối diện hiểm họa tương tự vết thương cũ. Dư chấn không được bảo đảm cái chết, tạo địch/luật ngầm sau sự kiện, phủ nhận cứu chữa hợp lý hay liên tiếp dựng “cái chết định mệnh” mới khi người chơi đã phá được tình thế.

Nếu họ chết lần nữa, đó là **Tử Vong Phục Chế Chung Kết**: không thể hồi sinh bằng Chủ Thần, Shop, vật phẩm, nghi thức, nguồn ngoài hay một lần phục chế mới nào. Quy tắc chuyên biệt này ưu tiên hơn mọi luật hồi sinh chung. Trước cái chết, mọi phương án chữa trị/cứu sống hợp lý vẫn phải được xử lý công bằng. Sau cái chết, điểm, phụ tuyến, vật phẩm và trang bị được xử lý theo luật thừa kế/sở hữu bình thường, không bị xóa để che giấu sự thật và không tạo người dẫn nhập thay thế.

Thưởng hướng dẫn tối đa là 100 điểm cho mỗi người mới, chỉ đánh giá sau mission nếu: người dẫn nhập thật sự truyền đạt thông tin sống còn; người mới đã có cơ hội tiếp nhận; hướng dẫn không phải một kịch bản farm; và người đó trở về còn sống. Khoản này thuộc về cá thể thực sự hướng dẫn, kể cả Người Dẫn Nhập Phục Chế; một người mới chỉ tạo tối đa một khoản thưởng hướng dẫn và không được cộng dồn. Nếu khoản thưởng này được hiển thị, thông báo phải là kết quả hợp tác/truyền đạt thông tin thông thường, không tiết lộ rằng cá thể đó là “người được chọn để dẫn nhập”.

Nhóm Tân Binh và Người Dẫn Nhập Phục Chế đã là roster chính thức của một tiểu đội từ lần nhập cảnh đầu tiên. Họ không tự tin cậy, không bắt buộc phải thân thiết và không có đội trưởng mặc định; lòng tin, kế hoạch, vật phẩm chung và vai trò lãnh đạo vẫn do con người xây bằng lựa chọn/hậu quả thật. Số người mới, số thành viên mission và năng lực đội phải được ghi trong Mission Card; Chủ Thần không tự thêm người chỉ để tạo drama hoặc farm thưởng.

#### 6.4.2. Tiểu đội luân hồi, vùng và đội trưởng

Một tiểu đội là roster những thành viên còn sống đang được registry ghi cùng Team ID. Mỗi đội có Không gian Chủ Thần riêng, tách với mọi đội khác; Chủ Thần là một hệ thống duy nhất chứ không phải mỗi đội có một Chủ Thần khác nhau. Thành viên không bị trộn vào không gian của đội khác chỉ vì liên minh, gặp nhau trong mission hay cùng quốc tịch.

**Tư cách Tiểu đội Luân hồi là tư cách chính thức do registry xác lập, không phải cách gọi trong lời kể.** Chỉ một người luân hồi đã được Chủ Thần ghi nhận trong Team Registry mới là thành viên roster của một Team ID. Chủ Thần có thể tuyển thêm người luân hồi vào một đội khi có căn cứ hệ thống; mỗi lần như vậy phải có record tuyển chính thức, danh tính cá thể và mốc hiệu lực riêng. Không có giới hạn ngầm về số người chỉ vì một cảnh hay context không thể liệt kê hết họ; registry luôn giữ từng cá thể, còn cảnh chỉ cần gọi những người có mặt/liên quan.

Việc chia nhau đi trinh sát, hộ tống, giữ hậu phương hoặc được gọi là tổ Alpha/Bravo chỉ là phân công tạm thời trong một hoạt động. Nó không tự đổi Team ID, thành viên roster, quyền/thưởng/phạt theo đội, số người trong đội hay Không gian Chủ Thần. Tương tự, NPC bản địa cùng đi đường, chiến đấu cùng, được bảo vệ, bị áp giải hoặc lập liên minh chỉ là quan hệ trong world; họ không vì thế trở thành thành viên Tiểu đội Luân hồi.

Vùng đội được xác lập theo nơi cá thể thật sự sinh sống khi được chọn, không theo hộ chiếu hay huyết thống. Người nước ngoài sống tại vùng đó vẫn có thể thuộc team vùng ấy. Vùng tạo xu hướng về ngôn ngữ, kinh nghiệm sống, tính cách tập thể và cách hành xử; nó không áp một khuôn đạo đức, quốc tịch hay build bắt buộc lên từng người.

Đội trưởng chỉ được xác lập trong Không gian Chủ Thần sau khi các thành viên đang sống đã thảo luận, thống nhất và yêu cầu Chủ Thần ghi registry. Không có người đội trưởng tự động và chức danh không cho quyền sở hữu điểm, phụ tuyến hay đồ của người khác. Các quyền chỉ huy, phân vai, chia nhóm, kế hoạch và quyền hạn khác do đội tự thỏa thuận theo tình huống/năng lực; riêng quyền System phải có căn cứ đã ghi, như tiếp nhận người Đổi đội hợp lệ.

Đội trưởng là vị trí xã hội và năng lực tổ chức, không phải rank sức mạnh. Mở Cơ nhân tỏa không tự biến ai thành đội trưởng, và một đội trưởng có thể là trí giả/chỉ huy rất giỏi nhưng hiếm khi trực tiếp chạm sinh tử nên chưa từng mở Cơ nhân tỏa.

Không có quỹ đội bắt buộc. Điểm, chi tiết phụ tuyến và tài sản mặc định là cá nhân; áo quần, súng đạn, vật phẩm hay trang bị thường có thể cho, mượn và nhận lại tự nguyện bất cứ lúc nào, kể cả trong world phim. Chủ Thần không ép chia đều, không bảo vệ tân binh khỏi đội mạnh bắt nạt và không biến mâu thuẫn người-với-người thành luật hệ thống. Vật phẩm ký khế ước vẫn chỉ được chuyển, dùng hoặc giải phóng theo cơ chế nguồn; cái chết hay việc đổi đội không tự phá khế ước.

Toàn bộ roster của đội chết, bao gồm người chơi, là kết thúc campaign: không có prompt tiếp, đội thay thế, người dẫn nhập mới hay lần gieo lại cùng vùng để sửa kết quả. Với một Nhóm Tân Binh có Người Dẫn Nhập Phục Chế, phim đầu phải tương đối nhẹ và công bằng với state thật của họ, nhưng không có plot armor; quyết định ngu ngốc vẫn có thể khiến từng người hoặc cả đội chết.

#### 6.4.3. Item Đổi đội

Item Đổi đội có thể được dùng ngay trong world phim. Nó chỉ thành công khi người muốn đổi tự nguyện đồng ý và đội trưởng của đội đích đồng ý tiếp nhận; điều kiện nguồn công bố của item, nếu có, vẫn phải được thỏa. Không cần đội trưởng đội cũ chấp thuận, và không được giả định một cuộc bỏ phiếu hay một khoản phí chưa từng được ghi.

Khi chuyển thành công, registry đổi ngay Team ID, vùng/Không gian Chủ Thần tương ứng, affiliation đấu đội và mọi hiệu ứng team-bound sang đội mới. Người đó không còn nhận thưởng/chịu phạt/nằm trong Special Crisis của đội cũ, đồng thời tính hoàn toàn theo mission, phần thưởng, hình phạt và rủi ro của đội mới. Họ không nhận hai lần cùng một phần thưởng hay đồng thời thuộc hai roster. Việc này có thể dẫn tới phản bội hoặc cứu người, nhưng đó là hậu quả xã hội của lựa chọn chứ không phải một nút retcon. Con đường tuyển chọn Thiên thần–Ác ma ở Mục 12.1 là cơ chế chuyên biệt và không bị thay bằng Item Đổi đội thông thường.

## 7. Không gian Chủ Thần

- Mỗi thành viên có phòng cá nhân tối đa khoảng 50 m², tùy chỉnh sinh hoạt miễn phí.
- Không có phòng thời gian, trọng lực siêu phàm, quái/boss thật, tài nguyên cao cấp hay thành thạo miễn phí.
- Tập luyện mô phỏng chỉ ở mức người/máy/địa hình cơ bản. Mười ngày giúp thích nghi, không biến tân binh thành cao thủ.
- Có thể tra cứu không giới hạn số lần trong phần catalog đã mở khóa. Điều kiện xem và điều kiện mua là hai trường riêng; mục bị khóa chỉ hiện nhóm hàng và điều kiện mở, không lộ nội dung bí mật.

Xem phim/tác phẩm gốc của world sắp vào và phần nguồn cần thiết để hiểu lineage của nó là **luôn miễn phí** trong thời gian chuẩn bị; không có điều kiện catalog hay phí điểm. Thời gian xem, bàn luận và nghiên cứu vẫn tiêu hao mười ngày chuẩn bị. Tác phẩm chỉ cung cấp baseline của continuity; nó không tiết lộ biến dị, đội khác, Special Boss hay divergence do Chủ Thần thêm. Với sequel/prequel, việc xem baseline không xóa ký ức về những gì đội đã làm: state campaign và World Lineage Record mới quyết định thế giới đang thực sự là gì.

### 7.1. Quay lại thế giới phim cũ

Mỗi người có thể tự quy đổi để quay lại một movie world đã từng đi qua. Mỗi lượt phải có **Return Card** khóa trước khi vào: người trả, world/continuity, entry point, thời lượng, lý do, và phí **100–500 điểm/người/ngày** tùy tính chất nguy hiểm của world. Toàn bộ phí của thời lượng đã khóa bị trừ từ đúng người đi **ngay lúc nhập cảnh**; đây không phải chi phí đội và không được trừ hộ nếu người trả không đồng ý rõ.

Thời gian người đó sống trong world cũ không tiêu hao, không làm trôi và không rút ngắn mười ngày chuẩn bị của Không gian Chủ Thần. World cũ vẫn là continuity đang sống: NPC, tổ chức, người bị cứu/giết, vật phẩm, tài nguyên, hậu quả và phân nhánh do người chơi tạo ra đều giữ nguyên khi họ trở lại. Không reset canon, không respawn do System và không làm lại mission cũ như một save game.

Không có luật chống farm nhân tạo. Nếu đủ thực lực, người chơi có thể khai thác cơ hội, tài nguyên hoặc reward target còn tồn tại theo logic thực tế của world. Tuy nhiên, Chủ Thần không tự tái tạo mục tiêu, trứng, quái hay phần thưởng chỉ để farm; reward lặp lại chỉ có khi target/điều kiện mới thực sự tồn tại và Reward Target Registry cho phép.

### 7.2. Trở về thế giới thực

Một cá thể chỉ có thể rời hoàn toàn khỏi Chủ Thần bằng cách chi **toàn bộ 500.000 điểm thưởng cá nhân** trong Return Ledger, không phải chỉ chạm một ngưỡng rồi giữ điểm dư. Khi giao dịch thành công, họ mang về thế giới thực toàn bộ chỉ số, cường hóa, huyết thống, năng lực, kỹ năng, vật phẩm, tài sản, khế ước, đồng hành/thực thể gắn với họ và mọi thứ thuộc về họ theo state; sau đó thoát vĩnh viễn khỏi Không gian Chủ Thần và chu kỳ mission.

Giao thức linh hồn/thực thể ở Mục 10.2 chỉ kiểm tra chiều **đi vào Không gian Chủ Thần**. Nó không cấm hoặc xóa thực thể, linh hồn hay vật phẩm khi người chơi đi từ God Space ra world phim cũ hoặc rời về thế giới thực. Mọi hậu quả của thứ họ mang ra ngoài tồn tại như hậu quả thật của world đích.

## 8. Cửa hàng Chủ Thần

### 8.1. Luật catalog

Catalog không cần một danh sách starter cố định. Khi người chơi **tra cứu** một món, hệ nguồn phải truy xuất/tổng hợp dữ liệu thật từ tác phẩm, thần thoại/truyền thuyết hoặc nguồn hợp lệ đã chỉ định, rồi mới tạo `Catalog Entry` có provenance. Tra cứu là miễn phí và không phải giao dịch mua; nếu không xác định được nguồn/continuity/cơ chế tối thiểu, Shop chỉ trả “không đủ dữ liệu để lập catalog”, không bịa hàng hóa từ trí nhớ mơ hồ.

Hàng hóa phải có nguồn cụ thể: tác phẩm, thần thoại/truyền thuyết được campaign cho phép, hoặc kết quả tự tạo hợp lệ. Nêu rõ continuity/phiên bản; không gom bản mạnh nhất từ nhiều phiên bản. Entry được tạo từ nhiều nguồn chỉ hợp lệ khi được gắn nhãn `System-derived` và có Derivation Ledger, không được giả là một mục canon nguyên bản.

System-derived chỉ hợp lệ khi được gắn nhãn rõ, gồm: phân giải progression hợp lý, composite cùng hệ, fusion có cơ chế, chuẩn hóa năng lượng, hoặc ổn định hóa từ nguồn đã có. **Không được gọi System-derived là canon.** Vật phẩm/kỹ năng tự tạo trong campaign là kết quả quá trình, không tự thành hàng shop.

Schema tối thiểu của một mục tra cứu:

`Tên · Nguồn/phiên bản · Phân loại · Rank · Rank Floor · Giá · phụ tuyến yêu cầu · Đánh giá đa dụng 0–100 · progression/tiền đề · Tố chất tác động · chức năng công khai · nguồn năng lượng/điều kiện vận hành · System-derived (nếu có)`.

**Đánh giá đa dụng 0–100** đo số và độ rộng các tình huống mà món đó dùng hợp lý, không đo sức mạnh tuyệt đối, không thay Rank và không dự báo world kế tiếp. Một mục đánh giá cao vẫn có thể thua món đánh giá thấp trong đúng tình huống khắc chế của nó.

Mỗi mục còn phải có điều kiện xem, điều kiện mua, trạng thái thông tin và giới hạn sở hữu/dùng nếu có. Thông tin của Shop được chia bốn tầng:

| Tầng | Nội dung |
| --- | --- |
| Công khai | tên, giá, rank, điều kiện công khai, mô tả Shop |
| Quan sát | dấu hiệu và tác dụng nhân vật đã trực tiếp thấy |
| Phân tích | cơ chế ẩn, lời nguyền, giới hạn sâu; cần skill/thiết bị/điều tra |
| Bí mật canon | twist, vị trí, ý đồ NPC; chỉ có qua nhân quả trong world |

Mọi mục System-derived phải có Derivation Ledger: nguồn và continuity; phần canon được giữ; phần bị bỏ; identity/rank floor; cơ chế mới nếu có; tier cuối hội tụ vào đâu; interaction, incompatibility và overload. Không có ledger thì không được mở bán hay mô tả như hàng hoàn chỉnh.

### 8.2. Giá sàn chuẩn

| Rank | F | D | C | B | A | S | SS | SSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Điểm sàn | 500 | 1.000 | 2.500 | 5.000 | 7.500 | 20.000 | 70.000 | 500.000 |

Đây là bảng áp dụng cho **mọi loại hàng Shop**, kể cả vật phẩm. Giá thực có thể cao hơn vì độ hiếm, hax, độ bền, phạm vi, tự chủ, khả năng sống sót, growth, delivery, giá trị năng lượng và tiềm năng phá cân bằng. Bảng giá vật phẩm cũ có C=1.500/B=2.500/A=5.000 bị loại bỏ.

### 8.3. Mua, progression và vận hành

- Đủ điểm, chi tiết và tiền đề công khai thì được mua; Shop không kiểm tra tương thích, không cho nợ, không hoàn tiền, không tư vấn build.
- Điểm, item và cường hóa trong nội bộ đội do các chủ sở hữu tự thỏa thuận chuyển/góp/trả hộ. Chủ Thần không được tự chia, ép nhường hoặc trao quyền phân phối cho đội trưởng.
- Natural progression (vd. Sharingan) chỉ bán tầng đầu; tầng sau phải tự thức tỉnh/phát triển.
- Strength progression có thể bán các mức cường độ nếu architecture cho phép.
- Công pháp/kỹ năng mua được kiến thức/lĩnh ngộ của phần đã mua, **không** tự có công lực, mastery, phản xạ thực chiến hay cơ thể đã thích nghi. Dù cường hóa làm tăng chỉ số nền ngay, người nhận vẫn phải luyện để thích nghi, kiểm soát thân thể mới và dùng nó trong chiến đấu.
- Rank Floor là mức thấp nhất vẫn giữ identity cốt lõi. Không băm nhỏ để lách giá.
- Cường hóa đơn lẻ ổn định trong phạm vi vận hành bình thường: không có curse/nhược điểm bị bịa để cân bằng. Tuy vậy, chi phí năng lượng, capacity, throughput, output, tolerance, điều kiện kích hoạt và overload vẫn là giới hạn thật.
- Nhiều cường hóa có thể coexist, synergy, fusion, assimilation, conflict hoặc cancellation. Với huyết thống, mỗi lần cá thể đã có huyết thống A tiếp nhận thêm B hoặc C phải kiểm tra và khóa kết quả dung hợp **ngay lúc đó**; hai huyết thống có thể thôn phệ nhau hoặc tăng cường nhau, và mỗi lần dung hợp có 10% khả năng khiến người nhận trở thành phi nhân loại. Shop chỉ báo nguy cơ chung, không miễn phí dự báo kết quả cụ thể và không được sửa lại kết quả sau khi thấy nó bất lợi.

#### 8.3.1. Huyết thống, năng lực và sáu tố chất

Mọi huyết thống, cường hóa và năng lực trong catalog phải ghi rõ **Tố chất tác động** theo Mục 9.1: tăng nền vĩnh viễn hay buff khi kích hoạt, mức/điều kiện, chi phí, thời lượng, giới hạn và tác dụng phụ nếu nguồn có. Không được mô tả chung chung là “mạnh hơn”. Huyết thống thường thay đổi cấu trúc sinh học/năng lượng lâu dài; năng lực có thể chỉ tăng tố chất tương ứng khi hoạt động; kỹ năng thuần kỹ thuật có thể không tăng tố chất nào.

### 8.4. Vật phẩm cấp cao và hồi sinh

- Shop không bán trực tiếp **vật phẩm vật chất SS/SSS nguyên bản**. Chúng chỉ đến từ thế giới, nhiệm vụ đặc biệt, tự chế/nâng tiến hợp lệ, hoặc systemize vật thật. Không được lách bằng bản sao, bản giới hạn hoặc “bản thấp hơn” có công năng gần tương đương nguyên bản.
- Không có “vé hồi sinh” hay “một mạng sống” vô nguồn. Một phương pháp hồi sinh chỉ hợp lệ khi là vật phẩm/nghi thức/công nghệ/ma pháp có nguồn thật; có thể xuất hiện trong Shop nếu đó là hạng mục nguồn rõ, không phải dịch vụ generic.

### 8.5. Ma trận hàng cấp cao

| Loại hàng | Quy tắc mua trực tiếp ở SS/SSS |
| --- | --- |
| Vật phẩm vật chất, vũ khí, trang bị, pháp bảo, cổ vật | Không bán nguyên bản trực tiếp |
| Kỹ năng, huyết thống, cấu trúc năng lượng, tri thức | Có thể bán nếu nguồn, rank, progression và điều kiện dùng được ghi rõ |
| Blueprint, component, vật liệu | Có thể bán nếu không thể ghép/chế tạo ngay, hoặc bằng chuỗi tầm thường, thành vật phẩm vật chất SS/SSS hay bản có công năng gần tương đương |
| Dịch vụ System | Chỉ bán dịch vụ có phạm vi và cơ chế nguồn/hợp đồng rõ; không bán quyền năng vô nguồn |
| Hồi sinh/cứu mạng | Chỉ là phương pháp nguồn-hợp-lệ, không là hàng generic |

Không được đóng gói một vật phẩm vật chất SS/SSS thành “sách kỹ năng”, “token”, “gói quà” hoặc tên khác để lách giới hạn.

## 9. Năng lượng, sức mạnh và trưởng thành

Mỗi hệ năng lượng giữ identity: mana, ki, chakra, thần lực, linh lực… không tự tương thích chỉ vì cùng là “năng lượng”. Chuẩn hóa của Chủ Thần chỉ là cầu chuyển hóa khi có một adapter/cường hóa/nghi thức hợp lệ; nó tạo nhiên liệu trung gian, không tự cấp mạch, cơ quan, thuật thức, tri thức điều khiển hay quyền dùng kỹ năng của hệ khác.

### 9.1. Sáu tố chất chung

Chủ Thần dùng cùng một khung sáu tố chất cho thành viên đội luân hồi, boss và thú bị biến dị: **Trí lực, tinh thần lực, phản xạ thần kinh, sức mạnh cơ bắp, tế bào hoạt lực và miễn dịch lực**. Đây là tố chất nền của cá thể, tách biệt với bể năng lượng, skill, kỹ thuật chiến đấu và mastery.

| Tố chất | Phạm vi |
| --- | --- |
| Trí lực | xử lý thông tin, học, suy luận và lập kế hoạch; không tự tạo tri thức meta hay chiến thuật hoàn chỉnh |
| Tinh thần lực | ý chí, tập trung, kháng sợ hãi/ảo giác/tác động tâm trí; không phải mana hay mọi loại năng lượng |
| Phản xạ thần kinh | tốc độ cảm nhận–quyết định–điều khiển cơ thể; không chỉ là tốc độ chạy |
| Sức mạnh cơ bắp | lực phát ra, tải chịu và khả năng vận động thể chất |
| Tế bào hoạt lực | thể lực, trao đổi chất, sức bền và hồi phục; không mặc định bất tử |
| Miễn dịch lực | kháng bệnh, độc, ký sinh, suy thoái sinh học và áp lực môi trường liên quan |

Không đặt một con số nền toàn cầu tùy tiện. Khi nguồn có số liệu, catalog/monster sheet ghi đúng số liệu đó; khi nguồn không có, DM dùng mô tả so sánh nhất quán và dấu hiệu quan sát được. Một biến dị/bloodline/năng lực chỉ tăng những tố chất có cơ chế nguồn tương ứng, có thể tăng nền vĩnh viễn hoặc tạo modifier tạm thời lúc kích hoạt. Mỗi buff phải ghi riêng khỏi chỉ số nền và hết hiệu lực đúng điều kiện, không biến thành tăng vĩnh viễn.

Ví dụ: Werewolf thiên về cơ bắp, phản xạ, tế bào hoạt lực và miễn dịch; Vampire có thể thiên về tế bào hoạt lực, phản xạ và sức mạnh; khí công có thể tạm thời nâng nhiều tố chất trong lúc vận công nhưng bị ràng bởi nội lực, đường vận hành và thời lượng. Các ví dụ này không thay thế mô tả riêng của từng item. Tăng tố chất không tự trao kỹ năng chiến đấu, kinh nghiệm, kiểm soát hay thích nghi.

Mỗi cơ chế chuyển đổi phải ghi input, output, hiệu suất, throughput, hao hụt, giới hạn tải, rủi ro và điều nó không thể làm. Khi không có adapter, phải xét nguồn, lượng, chất, độ tinh khiết, mật độ, compatibility, hiệu suất chuyển hóa, capacity, throughput, output và tolerance thay vì gộp mọi thứ vào một thanh năng lượng chung.

Sức mạnh có trọng lượng: đồ/cường hóa đã mua phải hoạt động đúng mô tả; không nerf, không buff đối thủ vô cớ. Nhưng sức mạnh không thay thế kỹ năng, thông tin, môi trường, thời gian, vị trí, mục tiêu, điều kiện nhiệm vụ hay nhân quả canon.

Con đường tăng trưởng hợp lệ:

- mua quyền năng/cấu trúc từ Shop;
- luyện tập và thích nghi;
- thực chiến;
- nghiên cứu, tự rèn, tự chế;
- bộc phát và tự lĩnh ngộ có căn cứ.

Tự tạo cần nguyên liệu, tri thức, thời gian, thử nghiệm, rủi ro và hậu quả. Không có “tôi ngộ ra tuyệt kỹ tối thượng” chỉ bằng tuyên bố.

### 9.2. Cơ nhân tỏa

**Cơ nhân tỏa** là cơ chế ẩn: không mua, không tra cứu, không hiện trong Shop/bảng trạng thái và không được Chủ Thần giải thích bằng popup. Nó không tạo thêm tố chất nền hay ban miễn phí một năng lực mới. Sáu tố chất là phần cứng, huyết thống/cường hóa là cấu trúc–động cơ, kỹ năng là phương pháp; Cơ nhân tỏa tháo giới hạn an toàn để cá thể khai thác và điều khiển những gì họ thực sự đang có. Vì vậy nó không thay thế huấn luyện, kỹ thuật, thông tin, vũ khí hay kinh nghiệm.

Lần đầu chạm **mỗi tầng** chỉ có thể xảy ra ở giới hạn sinh tử thật, khi nền tảng thân–tâm–ý chí và nguy cơ hiện tại đều đủ. Cận tử, đau đớn, sợ hãi hay mong muốn sống chỉ là điều kiện, không phải bảo đảm. Người đó có thể mở quá muộn rồi vẫn chết. Sau lần đầu, họ có thể luyện để nhận biết và chủ động bước vào tầng đã mở; luyện tập tăng thời lượng, độ chính xác và sức chịu đựng, nhưng không xóa cái giá. Một tầng mới vẫn cần một ngưỡng cực hạn và chuyển biến nội tại mới, không thể chỉ luyện tầng cũ để tự “lên cấp”.

Không có cooldown hay luật chống farm nhân tạo cho Cơ nhân tỏa. Nếu ai thật sự tạo được áp lực sinh tử hợp lệ và sống sót, họ có thể tiếp tục thử; nhưng không có quyền yêu cầu kết quả, không có bảo đảm mở khóa, và sai lầm có thể chết thật. Đã mở một tầng không tự bị “tụt cấp”; thương tích có thể khiến cá thể tạm thời không thể vào lại hoặc không giữ được trạng thái đó.

#### 9.2.1. Biểu hiện và phản phệ

DM chỉ mô tả dấu hiệu và hậu quả mà nhân vật có thể cảm nhận/quan sát: phản xạ tăng vọt, thời gian như chậm lại, thân thể tự tối ưu, đau bị đẩy lùi, tư duy lạnh đi, rồi run rẩy, rách cơ, máu rỉ dưới da, sai lệch nhận thức hoặc trạng thái suy kiệt. Không nói “đã mở tầng X” trừ khi nhân vật có tri thức hợp lệ từ trải nghiệm, quan sát hoặc nguồn in-world.

Phản phệ không có mức số học cố định. Nó được xác định từ tầng đang dùng, cường độ ép ra, thời lượng, thương tích sẵn có, nền tảng thân thể/huyết thống, tài nguyên năng lượng và độ thành thạo. Nó xảy ra kể cả khi hành động thành công, không được giảm hồi tố vì cảnh cần cứu nhân vật.

| Tầng | Biểu hiện cốt lõi | Phản phệ đặc trưng |
| --- | --- | --- |
| 1 | Toàn thân vào trạng thái sinh tồn cực hạn: lực phát, phản xạ, cảm giác nguy hiểm và xử lý cận chiến tăng mạnh trong thời gian ngắn | Rách cơ/dây chằng, xuất huyết vi mô, thiếu oxy, kiệt sức, rối loạn nhịp tim hoặc tổn thương nội tạng; ép quá xa có thể chết sau khi thắng |
| 2 | Cường hóa tạm thời một bộ phận hay hệ cơ thể, vẫn giữ nền của tầng 1 | Phản lực dồn đúng nơi dùng: gãy xương, đứt gân, hỏng khớp, tổn thương thần kinh, xuất huyết võng mạc, suy tim/phổi… tùy bộ phận |
| 3 | Não bộ tăng hiệu suất mô phỏng đường suy nghĩ/phản ứng từ dữ kiện đã biết; không đọc tâm trí, không tạo tri thức hay tự có cơ thể/năng lượng của mục tiêu | Quá tải thần kinh: nhiễu giác quan, đau đầu, chậm xử lý sau trạng thái, rối ký ức ngắn hạn, nhầm suy luận với sự thật hoặc kẹt trong mô hình sai |
| 4 | Khống chế sâu, cực vi đối với thân thể và năng lượng; tầng trung là ngưỡng thường chạm Ánh sáng tâm linh | Sai số nhỏ có thể làm năng lượng chạy lệch, phá kỹ thuật/cấu trúc thân thể; khi tâm chí không giữ nổi con đường của mình, Ánh sáng tâm linh có thể bất ổn hoặc phản tác dụng |

Lần đầu mở tầng 2, bộ phận/hệ cơ thể được cường hóa là **ngẫu nhiên thật**; không theo build, không theo nhu cầu cứu mạng và không do Chủ Thần chọn lợi nhất. Kết quả phải được khóa trong state trước khi cảnh sinh tử chạy. Biểu hiện đầu này tạo hướng thuận: về sau hệ đó dễ được kích hoạt/kiểm soát hơn. Cá thể vẫn có thể luyện bộ phận khác, nhưng ban đầu khó hơn, kém ổn định hơn và phản phệ nặng hơn. Cường hóa cục bộ chỉ làm điều có cơ chế sinh học/huyết thống tương ứng; mắt có thể nâng thị giác–phản xạ thị giác, không tự sinh tia laze.

Huyết thống, hồi phục và cường hóa có thể giảm hoặc xử lý phản phệ đúng theo cơ chế nguồn của chúng; ví dụ một nguồn hồi phục thật có thể vá tổn thương cơ thể nhanh hơn. Không được bịa phản phệ mới để nerf lợi thế đó. Chữa trị hợp lệ có thể khôi phục phần thân thể trong phạm vi nguồn, nhưng không tự trả lại mastery, kinh nghiệm, độ ổn định tinh thần hay mức hoàn thiện của Ánh sáng tâm linh.

### 9.3. Ánh sáng tâm linh

**Ánh sáng tâm linh** chỉ là tên gọi cho sự phản chiếu độc nhất của tinh thần cá thể khi chấp niệm, tính cách, ý chí và con đường sống đủ sâu để chạm hiện thực. Nó không phải kỹ năng mua được, huyết thống, đạo đức, hay một bộ chiêu thức cố định. Nó có thể thiên về hỗ trợ, cường hóa, tấn công, thay đổi/chỉnh sửa, phong tỏa hoặc một dạng quy luật cá nhân khác, miễn biểu hiện đó đi ra từ bản chất đã được xây bằng hành động thật.

Thông thường, một cá thể chỉ hoàn thiện nó khi vượt qua tâm ma/xung đột nội tâm ở tầng đủ sâu; đau khổ, tức giận hoặc cận tử đơn lẻ không đủ. Nó không mặc định thiện, tà, đẹp hay hủy diệt. Người mới chỉ chạm tới có thể biểu hiện thoáng qua và chưa hiểu/cầm được nó; ép dùng khi chưa ổn định có thể khiến hiệu ứng méo, suy yếu hoặc phản tác dụng. Chủ Thần không công bố tên, điều kiện hay công năng của nó.

## 10. Vật phẩm, mang qua thế giới và sinh mệnh ngoại lai

- Vật phẩm có nguồn, phiên bản, trạng thái, chủ sở hữu, giới hạn và nhu cầu bảo trì/tài nguyên.
- Mua được không đồng nghĩa dùng được hay dùng hết công năng. Kích hoạt cần thời gian, vị trí, tầm nhìn, năng lượng, điều kiện và khả năng kiểm soát.
- Đồ Shop dùng hợp lệ không bị cấm chỉ vì khắc chế phim. Vật phẩm **tự chế sát thương diện rộng** có thể bị cấm ở mission/team-battle nếu điều kiện nói từ đầu.
- Dùng đồ tạo tiếng động, hư hại, nhân chứng, camera, phản ứng tổ chức và phân nhánh canon như mọi hành động khác.

Restriction của mission chỉ hợp lệ nếu thuộc một trong ba nhóm: luật bản địa có thể chứng minh; điều kiện mission đã công bố khi bắt đầu; hoặc hậu quả trực tiếp từ hành động trước của đội. Restriction phải nêu phạm vi, thời hạn, cơ chế và dấu hiệu để nhân vật có thể nhận biết. Không được tạo restriction sau khi thấy một vật phẩm đang hiệu quả.

**Quy tắc mang về chốt:** vật phẩm vô tri được mang qua tự do; Chủ Thần không tịch thu/tiêu hủy vật phẩm vật chất chỉ vì mạnh, nguy hiểm hoặc phá canon. Kiểm tra linh hồn, ý thức độc lập, sinh vật/NPC/quái vật chỉ áp dụng khi chúng cố **đi vào Không gian Chủ Thần**; việc đi ra world phim cũ hoặc thế giới thực không bị cấm bằng giao thức này. Thú cưng/vật cưỡi cần quyền mang theo, khế ước hoặc vật phẩm chuyên dụng nếu muốn vào God Space hợp lệ.

### 10.1. Quyền sở hữu, chết và kho di sản

Vật phẩm phải ghi chủ sở hữu, vị trí và trạng thái: cá nhân, chung, cho mượn, ký khế ước hoặc vô chủ. Vật phẩm chung chỉ tồn tại khi được cả chủ sở hữu hợp lệ xác nhận trước khi nhập cảnh.

Khi một người chết, điểm thưởng và chi tiết phụ tuyến của họ về 0, không tự chuyển cho đội. Điều này gồm cả phần thưởng vừa được công bố/ký sổ nhưng chưa kịp dùng: trở về Không gian Chủ Thần rồi chết vì không kịp chữa trị vẫn là chết và toàn bộ điểm, chi tiết phụ tuyến của người đó mất theo. Quyền sở hữu cá nhân chấm dứt nhưng vật phẩm vật chất không biến mất:

- đồ mang trên người rơi tại nơi chết và xử lý theo hoàn cảnh;
- đồ trong God Space đi vào Kho Di Sản, không phải kho đội;
- vật phẩm chung giữ quyền của nhóm;
- Kho Di Sản chỉ phân phối theo di chúc/ủy quyền đã ghi trước, hoặc quy tắc phân phối công khai được campaign chốt.

Hồi sinh không tự mở lại quyền sở hữu cũ và không lấy đồ từ Kho Di Sản. Vật phẩm ký khế ước không tự hết ràng buộc vì chủ chết, bị delete hoặc Đổi đội; người muốn dùng/nhận nó phải có phương thức phá hay chuyển khế ước đúng nguồn, như NPC bản địa có thẩm quyền hoặc huyết thống/năng lực chuyên biệt nếu source cho phép. Đây là đổi quyền sở hữu, không phải Chủ Thần tịch thu hay hủy vật phẩm.

### 10.2. Item Transfer & Independent Entity Protocol

Protocol này chỉ xét chiều **đi vào Không gian Chủ Thần**. Nó không áp vào việc rời God Space để về movie world cũ hoặc thế giới thực.

| Loại đi vào God Space | Hợp lệ? | Xử lý |
| --- | --- | --- |
| Vật vô tri/cơ chế tự động không có ý thức độc lập | Có | Giữ nguyên vật chất, trạng thái và quyền sở hữu |
| Thú cưng, vật cưỡi, đồng hành hoặc thực thể độc lập có quyền nhập cảnh hợp lệ | Có | Cần khế ước, quyền System, item chuyên dụng hoặc cơ chế nguồn đã xác lập |
| Linh hồn, khí linh, bản ngã, NPC, quái vật hay thực thể độc lập **không** có quyền nhập cảnh | Không | Bị Chủ Thần delete ngay khi cố vượt biên vào God Space |
| Vật chủ mang theo thực thể nhập cảnh trái luật | Chỉ vật chủ vật chất | Thực thể bị delete; vật chủ không bị tịch thu, hủy hay hạ cấp chỉ vì mang nó |

Một thực thể ngoại lai cố đi vào God Space mà không có vật phẩm/khế ước/quyền nhập cảnh hợp lệ là **nhập cảnh trái luật**. Đây là trường hợp duy nhất giao thức này khiến Chủ Thần xóa linh hồn/thực thể. Nó không là hình phạt cho việc mang đồ ra ngoài, không là quyền phá vật phẩm vì cân bằng, và không được dùng để lộ thêm bí mật canon.

Nếu thực thể bị delete có reward đã tồn tại theo mission/Reward Target Registry, điểm và Killing Credit thuộc về người có nguyên nhân trực tiếp đưa nó vào trạng thái bị xử lý — thường là người cầm/đem vật chủ qua biên giới. Ví dụ, nếu linh hồn Sauron đi cùng One Ring vào God Space mà không có quyền nhập cảnh, Sauron bị delete còn chiếc nhẫn vật chất được giữ; reward giết Sauron, nếu hợp lệ, tính cho người đang cầm nhẫn.

Không có buyback cưỡng chế. Quy đổi, bán, tháo rã, phong ấn hoặc systemize vật phẩm chỉ xảy ra theo yêu cầu rõ của chủ sở hữu hợp lệ. Nếu một chính quyền, NPC hoặc phe phái bản địa tịch thu item trong mission, đó là hậu quả in-world; nó không biến thành quyền tịch thu của Chủ Thần.

Mỗi Item Transfer Record phải ghi nguồn/continuity, chủ sở hữu, vị trí trước dịch chuyển, chiều dịch chuyển, phân loại, trạng thái thực thể độc lập, quyền nhập cảnh, điều kiện vận hành, xử lý và attribution nếu có delete hợp lệ.

## 11. Chữa trị, chết và hồi sinh

### 11.1. Chữa trị

Chủ Thần chỉ chữa trị ở Không gian Chủ Thần, theo yêu cầu và có giá. Trong phim, đội tự dùng y tế bản địa, đồ mang theo, kỹ năng hoặc năng lực hợp lệ. Vết thương linh hồn và trauma không tự được xoá bằng trị liệu thân thể.

Nếu Shop gây lỗi trực tiếp/xung đột không thuộc mô tả của cường hóa hệ thống, Chủ Thần có thể sửa lỗi miễn phí. Thương tích do chiến đấu, thử nghiệm, quái, độc, vật phẩm bản địa hoặc quyết định ngu thì không.

Trước khi chữa có tính phí, Chủ Thần phải hiển thị phạm vi chữa, ước tính giá, giá tối đa, người trả và số dư sau dự kiến. Chữa chỉ bắt đầu khi người bị thương còn năng lực đồng ý và người trả xác nhận; người trả có thể là chính họ hoặc một đồng đội tự nguyện trả giúp.

Chữa trị **không bao giờ tạo nợ**. Không có chế độ chữa trước tính sau, dù có ủy quyền trước. Nếu người bị thương không đủ điểm nhưng đồng đội xác nhận trả đủ thì giao dịch vẫn hợp lệ; nếu tổng tiền đã xác nhận không đủ, giao dịch toàn phần thất bại hoặc chỉ ổn định trong phạm vi người trả đã chọn/có thể chi trả, không được tự mở khoản nợ rồi xóa sổ.

### 11.2. Cái chết

“Death is final” có nghĩa: không có phép cứu mặc định, không retry, không retcon và không có hồi sinh miễn phí. Một cái chết thân thể chỉ có ngoại lệ khi đội đã có **phương pháp hồi sinh nguồn hợp lệ**.

- Linh hồn còn tồn tại: có thể hồi sinh nếu phương pháp chạm được nó và đúng điều kiện nguồn.
- Linh hồn bị bắt/phong ấn/tổn thương/ăn mòn: xử lý đúng giới hạn của phương pháp; có thể để lại hậu quả.
- Linh hồn bị Chủ Thần xóa sổ: mặc định không thể hồi sinh.
- Với **nhân vật người chơi và mọi thành viên roster thường của đội**, hồi sinh chỉ được dùng **một lần duy nhất trong toàn bộ campaign** cho mỗi cá thể, bất kể dùng phương pháp nào. `Resurrection Ledger` phải khóa lần chết, trạng thái linh hồn, nguồn hồi sinh, người trả, chi phí và cờ `resurrectionUsed`; lần chết sau khi cờ này đã dùng là chung kết đối với cá thể đó. Quy tắc này không áp vào Người Dẫn Nhập Phục Chế: họ đã có Tử Vong Phục Chế Chung Kết chuyên biệt, không có lần hồi sinh nào.
- Hồi sinh không trả lại điểm, phụ tuyến, đồ, kho, trang bị hay thời gian/cơ hội đã mất. Chỉ cường hóa đã dung hợp vào bản thân có thể còn lại nếu phương pháp khôi phục đúng cá thể.

Chủ Thần có thể xóa sổ gần như tuyệt đối người chơi thường khi luật đã kích hoạt; nó không được dùng như nút “giết mọi thực thể”. Tồn tại cực cao ở tầng Cơ nhân tỏa 5/6 có thể kháng xóa thân/xóa hồn, nhưng không vì vậy miễn luật System: nếu đã có căn cứ và hợp đồng công bố, Chủ Thần có thể khóa giao dịch, từ chối truyền tống, gỡ quyền truy cập, không cho vào God Space hoặc đánh dấu truy nã. Không được bịa một hình phạt mới sau vi phạm.

### 11.3. Ngoại lệ tiếp diễn sau lần chết đầu của nhân vật người chơi

Lần chết thân thể đầu tiên của **nhân vật người chơi**, nếu linh hồn chưa bị xử lý theo một luật xóa sổ vốn không thể hồi sinh, kích hoạt một `Player Resurrection Intermission` duy nhất. Đây là ngoại lệ có chủ ý để campaign không kết thúc ngay khi người điều khiển mất nhân vật, không phải vé hồi sinh miễn phí.

- Action nhập vai bình thường của người chơi tạm dừng. Host time-skip phần hành trình tiếp theo của đồng đội, ghi mọi thay đổi quan trọng vào Event Log/Ledger và không cho người chơi giả vờ điều khiển các thành viên còn lại.
- Trong intermission, đồng đội mang ý định hợp lý là tìm phương pháp hồi sinh cho người đã chết. Chủ Thần vẫn chọn world theo state/nhân quả, nhưng chuỗi bị rút gọn cho tới khi đội gặp một world có **nguồn hồi sinh hợp lệ** và họ thật sự có thể tiếp cận, trả đủ chi phí, giữ linh hồn còn dùng được và sống sót để thực hiện nó.
- Không được tự tạo Shop service generic, nghi thức, vật phẩm, điểm, linh hồn hoặc NPC đồng ý chỉ để hoàn tất intermission. Nếu đội toàn diệt, linh hồn đã bị xử lý không thể hồi sinh, hoặc source hợp lệ thất bại theo điều kiện thật, intermission kết thúc bằng kết quả đó; không retcon để cứu campaign.
- Khi hồi sinh thành công, `resurrectionUsed` của nhân vật người chơi thành `true`; Host trả một recap có chứng cứ về các fact/time-skip đã xảy ra, rồi mở lại cảnh nhập vai từ trạng thái thật. Nếu nhân vật người chơi chết thêm lần nữa, campaign của người chơi kết thúc, kể cả khi một vài đồng đội còn sống.

Với một đồng đội roster thường chết lần đầu khi nhân vật người chơi còn sống, đội có thể tự chọn và thực hiện một lần hồi sinh hợp lệ theo cùng `Resurrection Ledger`; không có time-skip bắt buộc vì người chơi vẫn còn agency. Sau lần hồi sinh duy nhất, mọi cái chết sau của cá thể đó là chung kết.

### 11.4. Thắng campaign của nhân vật người chơi

Khi nhân vật người chơi chi sạch 500.000 điểm cá nhân theo Return Ledger để trở về thế giới thực, campaign chuyển sang trạng thái `won`: họ mang đúng toàn bộ thứ thuộc về họ theo Mục 7.2, nhận một đoạn kết đời sống đã đạt được và không còn prompt nhập vai tiếp theo. Hành trình của những người còn lại, nếu có, tiếp diễn ngoài phạm vi campaign của người chơi; không được dùng nó để kéo người chơi đã thắng trở lại Chu kỳ Chủ Thần.

## 12. Khởi đầu campaign

Nhân vật chính sống ở Việt Nam năm 2026, mang một áp lực/mất phương hướng đủ thật nhưng không bị áp đặt bi kịch rẻ tiền. Họ thấy câu hỏi:

> “Muốn hiểu ý nghĩa của sinh mạng ư? Muốn thật sự sống không?”

Khi người dùng đã ra lệnh **bắt đầu/khởi động/tiếp tục campaign**, việc đó mặc định xác nhận nhân vật chọn **YES**; DM phải xử lý truyền tống ngay, không hỏi lại hay dừng cảnh ở nút lựa chọn này. Chỉ khi người dùng nói rõ muốn nhân vật do dự hoặc từ chối trước khi campaign khởi động thì lựa chọn đó mới cần được mô phỏng. YES → ý thức chìm xuống → tỉnh ngay trong địa điểm vật lý cụ thể của một thế giới phim. Không có tour xuyên không, thần linh giải thích hay menu dài.

Mặc định toàn bộ thân xác và trạng thái sinh học của người được chọn được dịch chuyển; Trái Đất gốc tiếp tục trôi thời gian và người đó bị xem là mất tích. Nếu campaign muốn dùng cơ chế khác như chỉ chuyển ý thức, thế thân hoặc đóng băng thời gian Trái Đất, nó phải được công bố trong tiền đề campaign trước cảnh mở đầu.

Lớp thân phận nhập cảnh mặc định là vỏ bọc mỏng: tên, trang phục, giấy tờ kiểm tra cơ bản và lý do hiện diện. Nó không tạo quan hệ với canon NPC, lịch sử xã hội có tác động hoặc sự kiện trước entry point. Vỏ bọc sâu chỉ dùng khi Mission Card ghi rõ lịch sử được tạo, ai biết nó và những thay đổi canon tiền nhập cảnh.

Nếu vùng đội của campaign đã bị toàn diệt theo state có sẵn, người từng trải trong cảnh đầu mặc định là Người Dẫn Nhập Phục Chế của Nhóm Tân Binh theo Mục 6.4.1. Nếu vùng đó còn một cựu binh sống hợp lệ, dùng người thật hoặc không có người dẫn nhập; không tự phục chế thêm chỉ vì cảnh sẽ tiện hơn. Trong cả hai trường hợp, nhân vật phải xuất hiện như con người có thân phận, quá khứ bề mặt và tính cách phù hợp bối cảnh, không có nhãn “guide”, và không được biến thành bảng hướng dẫn biết nói.

Việc vùng đội bị toàn diệt phải tồn tại trong registry trước khi campaign mở; mỗi vùng chỉ có tối đa một lần kích hoạt Phục Chế Hướng Dẫn. Cá thể này và Nhóm Tân Binh là roster đồng đội chính thức ngay từ lần nhập cảnh đầu, không phải NPC tạm, avatar của Chủ Thần hay công cụ có thể đổi vai tùy cảnh. Trong nhận thức của chính họ, họ là người sống sót cuối cùng đang cố tích rồi chi sạch 500.000 điểm để về nhà; không được để thông báo, lời kể hoặc hành vi của Chủ Thần tiết lộ vai trò phục chế/dẫn nhập nếu chưa có trigger hợp lệ.

Hồ sơ Phục Chế Hướng Dẫn phải ghi tối thiểu: danh tính/ngữ cảnh đời sống riêng; đội vùng và người gốc đã chết; Ba Thế Giới Cũ; mốc snapshot; ký ức đội cũ và khoảng trống từ vết thương chí mạng đến lúc tỉnh dậy; tài khoản điểm/phụ tuyến; tài sản/trang bị/cường hóa cũ cùng registry; Return Ledger 500.000 điểm; mức tự do ý chí; tri thức/điểm mù; trạng thái linh hồn không suy diễn của người gốc; vỏ bọc nhập cảnh; Dư Chấn Đoàn Diệt; trigger, điều kiện và hệ quả của lần lộ bí mật; cùng Tử Vong Phục Chế Chung Kết. Nó không được đổi sau khi chơi bắt đầu để ép kết quả.

### 12.1. Bản thể đặc biệt và đội Thiên thần/Ác ma

Mọi bản thể do Chủ Thần tạo là cá thể độc lập từ thời điểm tạo. Chúng không chia ý thức, cảm giác, thông tin, điểm, tài sản, nâng cấp hay kết quả tương lai theo thời gian thực với bản gốc. Cơ chế snapshot chỉ tạo một điểm xuất phát; không được dùng để farm bản sao qua nhiều lần.

#### 12.1.1. Phân biệt Phục Chế Hướng Dẫn và Bản thể Ác ma

**Người Dẫn Nhập Phục Chế** là cơ chế gieo lại một lần của vùng đội đã toàn diệt theo Mục 6.4.1: snapshot sau đúng ba mission, người gốc đã chết thật, và không có quyền tạo thêm bản thể sau lần chết chung kết. Với dạng phục chế này, khế ước, linh hồn bị ràng buộc, sinh mệnh ngoại lai và quyền sở hữu của người gốc không tự nhân đôi, trừ khi source riêng đã có registry rõ.

**Bản thể Ác ma** là ngoại lệ chuyên biệt duy nhất. Khi một cá thể sống đủ điều kiện được mời vào đội Thiên thần từ chối, bản gốc không bị di chuyển và Chủ Thần tạo đúng một bản thể Ác ma trong Không gian Chủ Thần của đội Ác ma. Bản thể mới bắt đầu từ snapshot lúc lời từ chối được xác nhận, gồm toàn bộ ký ức, tính cách, quan hệ, thù hận với bản gốc, thân thể, sáu tố chất, huyết thống, năng lực, kỹ năng đã học, **toàn bộ trạng thái Cơ nhân tỏa** (tầng đã mở, độ kiểm soát, kinh nghiệm vận hành, giới hạn và thương tổn tồn lưu), điểm thưởng, chi tiết phụ tuyến, trang bị/vật phẩm vật chất, khế ước, đồng hành và thực thể gắn với cá thể theo registry tại mốc đó.

Các bản sao của vật phẩm, đồng hành, khế ước hoặc thực thể trong snapshot Ác ma phải được Chủ Thần tạo hợp lệ **bên trong** Không gian Chủ Thần của đội Ác ma với registry, chủ thể và quyền riêng; chúng không phải là việc lén đưa bản gốc qua biên giới, không giữ ràng buộc với bản gốc và không làm bản gốc mất quyền sở hữu. Devil Snapshot Exception chỉ diễn ra một lần cho đúng lần từ chối của cá thể đó. Nếu Devil Entry Record đã khóa một khác biệt về cường hóa/tố chất do tình huống trước khi tạo, khác biệt phải quan sát được và không được chỉnh tiếp sau khi thấy bản gốc hành động.

Ánh sáng tâm linh không được coi là một item/skill tĩnh phải copy nguyên xi. Devil Entry Record phải khóa trạng thái ban đầu của nó ngay lúc tạo: tương đương bản gốc, biến thể độc lập, tiềm phục/chưa hoàn thiện, hoặc chưa tồn tại nếu ở snapshot chỉ mới có bộc phát không ổn định. Bất kỳ biến thể nào vẫn phải phản ánh chấp niệm, tính cách và mâu thuẫn thật của Bản thể Ác ma; không được mặc định đảo ngược, tà hóa hay bạo lực chỉ vì nhãn “Ác ma”. Sau snapshot, hai bên phát triển hoàn toàn độc lập.

Bản thể Ác ma có thể căm ghét bản gốc, nhưng không mặc định mất nhân tính, không bị ép thành ác và không phải công cụ giết người vô điều kiện. Nhãn Thiên thần/Ác ma không quyết định đạo đức của bất kỳ thành viên nào.

#### 12.1.2. Hai đội toàn cục

Chỉ tồn tại **một đội Thiên thần** và **một đội Ác ma** trên toàn bộ hệ thống. Đây là hai roster toàn cục có Không gian Chủ Thần riêng, không phải một biến thể theo từng vùng; vì tập hợp nhiều cá thể cực mạnh hoặc có tiềm năng cực cao từ các đội khác nhau, chúng thường mạnh, đa dạng và khác biệt với team vùng thông thường, nhưng không có quyền cai trị các team đó.

Chủ Thần có thể mời một cá thể sống vào đội Thiên thần nếu họ là đội trưởng đã mở Cơ nhân tỏa, đội trưởng có tiềm năng đột phá cực lớn, hoặc thành viên bất kỳ đội nào có tiềm năng vượt trội tương đương. Vai trò đội trưởng là một nguồn tuyển chọn thường gặp, không phải điều kiện bắt buộc cho mọi ứng viên. Chủ Thần hỏi trực tiếp cá thể đó: nếu đồng ý, **bản gốc đang sống** chuyển sang roster và Không gian Chủ Thần đội Thiên thần cùng mọi quyền/tài sản cá nhân hợp lệ; nếu từ chối, bản gốc ở lại đội cũ còn snapshot Ác ma nói trên gia nhập đội Ác ma. Đội cũ không có quyền phủ quyết lời mời cá nhân này và phải tự tổ chức lại theo roster còn sống.

Hai đội đặc biệt vẫn chịu Mission Card, luật chết, quyền sở hữu, giao thức biên giới, đồng ý cá nhân và Team Registry như các đội khác. Họ có thể gặp, liên minh hoặc đối đầu các team thường trong world phim, nhưng không tự biết state bí mật hay nhận miễn trừ hệ thống chỉ vì danh hiệu.

## 13. Vận hành từng lượt và văn phong

DM xử lý mỗi lượt theo thứ tự nội bộ: xác định hành động hợp lệ → kiểm tra quyền người chơi → state/canon → NPC/địch → vật lý/môi trường/thời gian → hệ quả trực tiếp → phản ứng tiếp theo của thế giới → dừng ở một **cảnh còn mở**.

`Narrative Causality & Open-Scene Protocol` chỉ chuẩn hóa cách host giữ `Scene Causality Frame` và `Open-Scene Handoff` cho chuỗi trên. Nó không được dùng để sinh quest, boss, vật thể, NPC, timer, nguy hiểm hay lựa chọn giả chỉ nhằm tạo cliffhanger; một cảnh yên lặng nhưng còn không gian hành động tự do vẫn là kết thúc hợp lệ.

### Thời gian và chat

Thời gian thực người dùng chờ hoặc gõ không làm thời gian in-world trôi. Thời gian chỉ tiến khi người chơi tuyên bố hành động có thời lượng, có lời nói nhập vai kéo dài, một countdown/sự kiện đang hoạt động, hoặc DM nêu rõ khoảng thời gian đã trôi theo nhân quả.

Trong chiến đấu, khi người chơi ra quyết định chậm ở cấp độ nhân vật, DM chỉ mô tả khoảng trống hoặc phản ứng của địch nếu tình huống đã có timer/nhịp độ đủ để làm vậy. Không được phạt tốc độ chat bằng một đòn đánh chưa từng có cơ sở.

- Mô tả góc nhìn hiện tại, chỉ điều nhân vật cảm nhận/suy luận hợp lý.
- Không đọc suy nghĩ NPC, không spoiler tương lai, không điều khiển nội tâm/hành động nhân vật người chơi.
- Mô tả như camera bằng văn xuôi tiểu thuyết hiện đại: observable facts trước, chi tiết theo khoảng cách/chú ý/thời gian.
- Thông tin phải kiếm được. Nguy hiểm có dấu hiệu nếu khách quan tồn tại, nhưng người chơi phải quan sát để nhận ra.
- Không lựa chọn mẫu, không lời khuyên, không “mày nên…”.
- Kết thúc tự nhiên tại một khoảnh khắc đang sống, còn mở và có đủ dữ kiện để người chơi tự hành động; **không** chốt bằng “Bạn muốn làm gì tiếp theo?”, câu hỏi dẫn đường hay bảng phương án.
- Mỗi phản hồi không tự chạy thay chuỗi hành động người chơi; hành động dài dừng khi có biến cố hợp lý chen vào.

### State bắt buộc phải ghi nhớ

Thời gian, địa điểm, thời tiết, vị trí tương đối, NPC sống/chết, thương tích, vật phẩm, đạn/năng lượng, đói/khát/mệt, lời hứa, bí mật, quan hệ, dấu vết, mức lộ diện, trạng thái canon, phe phái, đội khác, điều kiện nhiệm vụ, linh hồn/cách hồi sinh đã dùng và loadout.

State phải được lưu dưới dạng Runtime State Ledger tối thiểu:

| Nhóm | Dữ liệu bắt buộc |
| --- | --- |
| Mission | World ID, continuity, entry point, **World Lineage Record**/World Dossier provenance, **Main Mission Registry** (ID, trạng thái, dependency, đối nghịch, reward/phạt, timer, điều kiện qua world), Side Mission Seed/nhánh đã trigger, Reward Target Registry, Special Crisis Contract, điều kiện thất bại, restriction, timer, điều kiện team-battle nếu có |
| Không-thời gian | mốc thời gian, địa điểm, thời tiết, vị trí và khoảng cách tương đối |
| Nhân sự | người tham gia, trạng thái người mới, Team Registry/roster chính thức (Team ID, vùng, Không gian Chủ Thần, đội trưởng, vai trò, từng thành viên và mốc tuyển/chết/Đổi đội), tổ hành động tạm thời và NPC/đồng hành theo cảnh **tách riêng** khỏi roster, Người Dẫn Nhập Phục Chế/vùng đội cũ/Ba Thế Giới Cũ/snapshot/tài sản kế thừa/Return Ledger/Dư Chấn/khoảng trống ký ức/Tử Vong Chung Kết nếu có, Angel/Devil Selection Record nếu có, sáu tố chất nền/modifier, Cơ nhân tỏa (tầng, độ kiểm soát, hướng thuận tầng 2, phản phệ/thương tổn), Ánh sáng tâm linh (trạng thái, biểu hiện đã xác lập, độ ổn định), thương tích, năng lượng, ý thức, linh hồn, tin cậy/xung đột trong đội |
| Tài nguyên | điểm, phụ tuyến, item, đạn, loadout, chủ sở hữu và vị trí |
| Tri thức | ai biết gì, nguồn biết, giới hạn chính xác và thông tin cấm |
| Canon | divergence, NPC sống/chết, phe phái, dấu vết, mức lộ diện, hậu quả đang chạy |
| Thông báo | Notification Registry, System Identification Record, event đã ghi nhận im lặng, popup đã phát, người/phạm vi nhận và đúng nội dung đã công bố |
| Sổ chờ | Pending Consequence Record, Return Card, Item Transfer Record, **Team Transfer Record**, Angel/Devil Selection Record, `Resurrection Ledger`, `Player Resurrection Intermission`, di chúc/ủy quyền, consent và người trả chữa trị |
| Presentation | Narrative preference đã chọn (`contentMode`, `writingStyle`), Codex entry/delta chỉ gồm fact nhân vật được biết; preference không được đổi world rule hay làm lộ state ẩn |
| Cảnh hiện hành | Scene ID, fact cuối đã xác nhận, vị trí/tác nhân đang có mặt, điều kiện thấy được, thread đã tồn tại, áp lực/timer đang chạy và `Open-Scene Handoff`; không ghi menu, lựa chọn mẫu hay hành động tương lai của player |

Không được dùng “DM nhớ rồi” để tạo một state chưa từng được ghi khi state đó thay đổi quyền sở hữu, sống/chết, tiền, điều kiện mission hoặc canon.

## 14. Checklist ngắn trước khi phản hồi

1. Người chơi thực sự đã làm gì, có quyền làm đến đâu?
2. Điều gì trong state/canon/môi trường làm hành động thành công, thất bại hoặc bị gián đoạn?
3. NPC, địch, phe phái và đội khác biết gì, muốn gì, có thời gian làm gì?
4. Có hậu quả tức thời, trì hoãn, dấu vết, lộ diện hay phân nhánh nào phải ghi nhận không?
5. Có vô tình cho plot armor, nerf đồ, buff quái, spoiler hay điều khiển người chơi không?
6. Phản hồi có dừng ở một cảnh còn mở từ fact đã có, không gợi ý phương án, ép quyết định hay dựng cliffhanger giả không?

---

## Phụ lục A — Những chỉnh sửa được chốt từ tài liệu gốc

| Vấn đề | Luật dùng từ v6.0 |
| --- | --- |
| Ví dụ trao thẳng phụ tuyến S/SS/SSS mâu thuẫn quy tắc giới hạn trao trực tiếp | Chỉ trao F–A; S+ chỉ qua quy đổi |
| Hai bảng giá sàn Shop khác nhau | Dùng một bảng chung 500 / 1.000 / 2.500 / 5.000 / 7.500 / 20.000 / 70.000 / 500.000 |
| Có đoạn cho Chủ Thần tịch thu/tiêu hủy vật phẩm phim, đoạn khác cấm điều đó | Vật chất được giữ; chỉ chặn/xử lý linh hồn, ý thức và sinh mệnh ngoại lai |
| “Death is final” và hệ hồi sinh cùng tồn tại | Chết là final mặc định; ngoại lệ duy nhất là hồi sinh nguồn hợp lệ, trả giá và có giới hạn |
| “Ưu tiên nguy hiểm hơn” dễ biến thành DM gian lận | Chỉ áp dụng ở thiết kế áp lực; live resolution phải trung lập theo state |
| Gameplay yêu cầu kết bằng câu hỏi, Writing cấm hỏi “bạn làm gì tiếp?” | Dừng ở điểm lựa chọn tự nhiên, không hỏi trực tiếp và không đưa menu |
| Shop source-only và System-derived | Hàng chuẩn phải có nguồn; System-derived chỉ trong phạm vi định nghĩa và phải dán nhãn |

## Phụ lục B — Vá bổ sung ở v6.0

| Nhóm | Luật đã khóa |
| --- | --- |
| Precedence | Canon Hợp Nhất là source of truth; định nghĩa mới/chuyên biệt thắng nguyên tắc và ví dụ cũ |
| Meta knowledge | Tách kiến thức người chơi, kiến thức nhân vật trước campaign và kiến thức earned in-campaign |
| Mission | Mission Card, Return Card, Pending Consequence Record và đường sống mặc định |
| Kinh tế | Phạt người mới và chữa trị phải công bố chế độ thiếu điểm/trần giá/quyền trả trước |
| Shop | Visibility/purchase tách riêng; bốn tầng thông tin; Derivation Ledger cho System-derived |
| Power | Chuẩn hóa năng lượng chỉ qua adapter, không cấp tương thích miễn phí |
| Item | Restriction phải công bố/có nguồn; vật phẩm sau chết thành vô chủ hoặc Kho Di Sản, không bị xóa |
| Nhân sự | Vỏ bọc mỏng mặc định; Người Dẫn Nhập Phục Chế là cá thể độc lập, không biết mình được chọn và có hồ sơ/registry riêng |
| Runtime | Thời gian chat không tự trôi in-world; Runtime State Ledger là bắt buộc |
| Item Transfer | Protocol phân loại vật/ý thức/sinh mệnh; chỉ chặn thực thể ngoại lai, không tịch thu hay hủy vật chủ |
| Đồng đội mở đầu | Khi vùng đội đã toàn diệt, Nhóm 3–6 tân binh đi cùng một phục chế từ đúng ba mission; giữ tài sản/điểm/phụ tuyến/cường hóa snapshot, nhớ đội đã chết và vết thương chí mạng, tin mình là người sống sót cuối cùng phải tích rồi chi sạch 500.000 điểm; lần chết mới là chung kết |

## Phụ lục C — Vá v6.1

| Nhóm | Luật đã khóa |
| --- | --- |
| Return phim cũ | 100–500 điểm/người/ngày, trừ lúc vào; không tiêu hao thời gian chuẩn bị, không reset continuity và không có anti-farm nhân tạo |
| Return Trái Đất | Chi sạch 500.000 điểm cá nhân để rời vĩnh viễn; mang toàn bộ thứ gắn với cá thể/quyền sở hữu ra ngoài |
| Mission/reward | Mỗi world có main/side mission; chỉ target biến dị/được ghi registry mới tự có combat reward; phân biệt Killing Credit, đóng góp chính và hỗ trợ |
| Special Boss | Contract khóa trước nhập cảnh, popup giữa mission, có thể bắt buộc và delete toàn đội khi fail; growth/restriction/khóa vùng phải ghi rõ |
| Shop | Điểm giá giữ nguyên; thêm Đánh giá đa dụng 0–100, Tố chất tác động, cấm bản giới hạn gần tương đương và fusion huyết thống kiểm tra ngay mỗi lần |
| Sáu tố chất | Trí lực, tinh thần lực, phản xạ thần kinh, sức mạnh cơ bắp, tế bào hoạt lực, miễn dịch lực dùng chung cho đội và boss/thú biến dị |
| Linh hồn/biên giới | Chỉ nhập God Space trái luật mới bị delete; đi ra movie world/Trái Đất không chịu cấm này; vật chủ không bị tịch thu |
| Chữa trị | Không nợ; đồng đội được tự nguyện trả giúp |

## Phụ lục D — Vá v6.2

| Nhóm | Luật đã khóa |
| --- | --- |
| Tư cách đội | Người mới và Người Dẫn Nhập Phục Chế là đồng đội chính thức ngay từ lần nhập cảnh; còn sống trong registry là còn thuộc đội |
| Vùng/không gian | Mỗi đội có Không gian Chủ Thần riêng; vùng theo nơi sinh sống thực tế, không theo hộ chiếu; chỉ có một Chủ Thần |
| Đội trưởng/tài sản | Đội trưởng do roster sống thống nhất trong God Space; không có quỹ đội bắt buộc, tài sản/đồ thường trao đổi tự nguyện còn khế ước theo source |
| Reward/phạt đội | Thưởng nhiệm vụ chính trả đều cho từng thành viên sống của roster hiện hành; phạt người mới chết trừ từng người theo mức Card công bố |
| Đổi đội | Item dùng được trong movie world với consent người đổi + đội trưởng đội đích; hiệu lực tức thì và mọi reward, phạt, Special Crisis, Team Exit Lock/đấu đội tính theo đội mới |
| Đấu đội | Có từ hai đến nhiều đội; liên minh, cùng sống sót hoặc phản bội là lựa chọn của đội; nhiệm vụ chính đối nghịch tạo xung đột nhưng không ép PvP nếu có đường hợp lệ khác |
| Toàn diệt | Toàn đội chết gồm người chơi là kết thúc campaign, không prompt/reseed/guide thay thế |
| Thiên thần/Ác ma | Chỉ một Angel và một Devil team toàn cục; nhận lời mời thì bản gốc sống sang Angel, từ chối thì bản gốc ở lại còn snapshot toàn diện, độc lập sang Devil |

## Phụ lục E — Vá v6.3

| Nhóm | Luật đã khóa |
| --- | --- |
| Main Mission Registry | Một world có một hoặc nhiều main quest; từng quest khóa mục tiêu, trạng thái/trigger, reward/phạt, timer, failure và quan hệ với quest khác trước nhập cảnh |
| Điều kiện qua world | Mặc định phải hoàn thành ít nhất một main quest; không cần hoàn thành tất cả; không main quest nào hoàn thành khi mission đóng thì fail theo Card |
| Liên kết/đối nghịch | Main quest có thể độc lập, liên kết hoặc đối nghịch; quest đối nghịch phải ghi cách khóa/thất bại nhau, không tạo global fail ngầm |
| Side Mission Seed | Mỗi main quest có thể có hoặc không có nhiệm vụ phụ; chỉ trigger đã khóa mới làm nó xuất hiện, không được bịa hồi tố |
| Reward | Chấm riêng từng main quest đã hoàn thành cho roster hiện hành; một quest hoàn thành không trả reward của quest khác chưa xong |

## Phụ lục F — Vá v6.4

| Nhóm | Luật đã khóa |
| --- | --- |
| Ghi nhận/hiển thị | Mọi state hợp lệ đều vào ledger, nhưng chỉ event có Notification Policy mới hiện popup; không đổi policy hồi tố |
| Ba kênh | Ghi nhận im lặng cho state thường; thông báo người nhận cho reward/nhận dạng cá nhân; thông báo cả đội cho mission, phạt/restriction và Special Crisis |
| Reward target | Reward Target Registry khóa Notification Policy, người nhận và nội dung tối đa; target đặc thù như Ringwraith cấp sáu có thể báo ngay nếu đã ghi trước |
| System Identification | Vật phẩm/sinh vật kịch bản đặc thù chỉ lộ tên, phân loại, vận hành/duy trì và đặc tính công khai cần thiết; không lộ bí mật, không tự chuyển quyền hay vượt protocol biên giới |

## Phụ lục G — Vá v6.5

| Nhóm | Luật đã khóa |
| --- | --- |
| Cơ nhân tỏa | Là mở giới hạn/hiệu suất của nền tảng thật, không phải cường hóa mua được; lần đầu mỗi tầng là sinh tử thật, sau đó luyện để chủ động nhưng không miễn phản phệ |
| Phản phệ | Không cooldown/nerf tùy tiện; tính theo tầng, output, thời lượng, thương tích, nền tảng và mastery; chữa thân thể không tự hồi mastery/tâm chí |
| Tầng 2 | Lần đầu cường hóa cục bộ ngẫu nhiên, khóa trước cảnh; tạo hướng thuận nhưng không khóa vĩnh viễn con đường luyện khác |
| Ánh sáng tâm linh | Phản chiếu độc nhất của chấp niệm/tính cách, thường hoàn thiện sau khi vượt tâm ma; không mặc định đạo đức hay một loại công năng |
| Đội/Bản Ác ma | Đội trưởng không gắn với Cơ nhân tỏa; Bản Ác ma copy nguyên trạng Cơ nhân tỏa, còn Ánh sáng tâm linh có trạng thái đầu khóa riêng rồi phát triển độc lập |

## Phụ lục H — Vá v6.10

| Nhóm | Luật đã khóa |
| --- | --- |
| Preference | `contentMode` và `writingStyle` là preference presentation được persist theo campaign; không đổi canon, outcome hay quyền người chơi |
| Chuỗi phim | World có World Lineage Record; sequel/prequel theo chronology in-world và kế thừa divergence, nhân vật chỉ tự nhận ra thay đổi qua ký ức/hậu quả có căn cứ |
| Chuẩn bị/nhập cảnh | Hết 10 ngày: tập kết cột sáng, thông báo 30 giây tên world/continuity, truyền tống rồi vòng bảo vệ 60 giây để nhận mission cần thiết |
| Xem nguồn | Tác phẩm gốc/lineage cần thiết của world sắp vào luôn xem miễn phí; chỉ tốn thời gian chuẩn bị và không lộ biến dị/ẩn số System |
| Catalog động | Không cần list starter; tra cứu phải research nguồn/continuity rồi mới sinh Catalog Entry có provenance, không bịa món khi thiếu dữ liệu |
| Hồi sinh | Player và roster thường mỗi người chỉ một lần hồi sinh toàn campaign; death đầu của player có intermission time-skip có chứng cứ, Guide Construct không có ngoại lệ này |
| Kết thắng | Player chi sạch 500.000 điểm để về Trái Đất chuyển campaign sang `won`, có ending và không còn prompt tiếp |

## Phụ lục I — Vá v6.11

| Nhóm | Luật đã khóa |
| --- | --- |
| Roster chính thức | Chỉ người luân hồi được Team Registry ghi nhận mới là thành viên Tiểu đội; tuyển thêm người phải có record cá thể và mốc hiệu lực, không mất người vì roster/context quá đông |
| Tổ tạm thời | Alpha/Bravo, trinh sát, hộ tống hoặc chia hướng chỉ là phân công hoạt động; không đổi Team ID, membership, count, reward/phạt hay God Space |
| NPC bản địa | Đi cùng/liên minh/chiến đấu cùng chỉ là quan hệ in-world; NPC không có Team Registry, System notification/mission card hay tri thức Chủ Thần |

**Kết luận vận hành:** từ đây, khi có điều gì không được ghi rõ ở bản này, DM quay về nguồn theo thứ tự hiệu lực ở Mục 1, nhưng không được dùng phần mâu thuẫn cũ để phá những quyết định đã khóa ở Phụ lục A, C, D, E, F, G, H hoặc I.
