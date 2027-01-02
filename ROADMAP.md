# 📝 Ghi chú phát triển sau (Backlog)

Những việc đã thống nhất là **để lại làm sau**. Đánh dấu `[x]` khi xong.

## Giao diện (UI)
- [ ] Thay emoji icon của 57 game/tiện ích bằng bộ icon/ảnh nghệ thuật riêng (hiện dùng emoji trên nền gradient theo thể loại).
- [ ] Ảnh minh hoạ thật cho thẻ game (cần cung cấp ảnh; đề xuất 16:10, WebP < 60 KB).
- [ ] Gắn skeleton loading (đã có sẵn class `.skel`) cho danh sách phòng online, thư viện khoá học, CMS.
- [ ] Bỏ emoji còn sót trong nội dung banner "Gợi ý cho bạn" (`js/ads.js`) và nút bên trong từng game.
- [ ] Đổi màu vẽ trên canvas của một số game cho khớp bảng màu mới (rắn, xếp hình…); không ảnh hưởng luật chơi.
- [ ] Trang bảng xếp hạng và hồ sơ người chơi (cần thiết kế dữ liệu Firebase trước — hiện chưa có).
- [ ] Thông báo (chuông) trên thanh đầu trang khi có tính năng thông báo thật.
- [ ] Chuyển trang 404/500 sang tông tối nếu muốn đồng bộ (đang giữ phong cách đỏ–vàng Tết).

## Bảo mật & vận hành
- [ ] Bắt xác minh email khi đăng ký; chặn đoán mã `setup/secret` (đổi/xoá sau khi có admin).
- [ ] Dọn phòng rác phía server (Cloud Function/cron) thay vì chỉ khi admin mở CMS.
- [ ] Repo private + deploy qua Cloudflare Pages/Netlify nếu muốn ẩn hẳn mã nguồn gốc.
- [ ] Điền thông tin liên hệ quảng cáo trong `js/ads-config.js` (`contact`) và tên chủ sở hữu trong `LICENSE`.

## Tính năng
- [x] Xe Ôm Sài Gòn 3D: 4 nhân vật, 4 hãng hư cấu, chở khách/đồ ăn/giao hàng, chi phí mỗi ngày, ước mơ.
- [x] Xe Ôm Sài Gòn bản 2: rẽ vào hẻm, kẹt xe, khách bom hàng, hình ảnh dựng bằng Blender.
- [x] Xe Ôm Sài Gòn bản 3: rẽ ngã tư, đường Hoa Sen + Bờ Kè, 4 hẻm, bản đồ nhỏ, giao diện gọn.
- [x] Xe Ôm Sài Gòn: trang trí theo lễ hội và 4 mùa theo ngày thật, báo cuốc trong điện thoại.
- [ ] Xe Ôm Sài Gòn: thử điện thoại/GPU thật, cân bằng nhiều ngày, đèn đỏ cho đường nhánh.
- [x] Vân Ẩn Tu Tiên 3D: năm cảnh giới, luyện đan, ngự kiếm, giao chiến, bí cảnh, rèn pháp bảo, thiên kiếp.
- [ ] Vân Ẩn Tu Tiên: thử điện thoại/GPU thật, nghe lại âm thanh, cân bằng nhiều ngày, thêm model yêu thú riêng, thêm bí cảnh.
- [x] The Haunted House bản 2: hồn ma là người thật, cảnh hù doạ khi bị bắt, 3 độ khó, sáng hơn.
- [ ] The Haunted House: thử trên điện thoại/GPU thật, nghe lại tiếng hét, cân bằng 3 độ khó.
- [ ] Lớp học 1-1: mã phòng dài hơn 4 số hoặc thêm mật khẩu phòng.
- [ ] Dọn các lớp "ma" cũ trong CMS (tab Phòng) sau khi dán Rules mới.

## 🎮 Danh mục game sẽ phát triển thêm
Tham khảo từ một trang game lớn (ảnh bạn gửi). Hiện web có các nhóm: **Arcade, Trí tuệ, Phản xạ, Bàn cờ, Nhiều người (online), Học tập**, cùng nhóm tiện ích. Dưới đây là các danh mục **chưa có** — làm dần khi có thời gian, ưu tiên chọn game nhẹ, chơi được trên điện thoại.

### Ưu tiên cao (hợp với web hiện tại)
- [x] **Game 2 người** (cùng máy): Pong ✔, Xe tăng đối kháng ✔ (còn: bắn tàu, đua xe 2 người, đấu kiếm…)
- [x] **Hành động**: Diệt zombie ✔, Bắn cung ✔, Xạ thủ bắn tỉa ✔, Không chiến ✔
- [x] **Thể thao**: Đá phạt đền ✔, Bóng rổ ✔, Bida ✔, Bowling ✔
- [x] **Mô phỏng**: Nông trại ✔, Tiệm bánh ✔, Nhà bếp nhỏ ✔ (còn: bán hàng)
- [x] **Toán & chữ**: Toán nhanh ✔, Đố từ vựng ✔, Ghép chữ ✔
- [x] **Sáng tạo**: Tô màu theo số ✔, Vẽ & trang trí ✔, Thời trang công chúa ✔ (còn: trang điểm, làm tóc, làm móng)
- [x] **Đua xe** ✔, **Ăn kẹo (kiểu Pac-Man)** ✔, **Đặt bom (Bomberman)** ✔, **Người que chạy** ✔ (còn: Mario-like, Contra-like)
- [x] **Mê cung** ✔, **Đào vàng** ✔, **Thoát khỏi nhà ma** ✔ (còn: escape room nhiều phòng, chọc phá)

### Theo chủ đề & mùa lễ
- [x] **Lễ hội**: Hứng lì xì Tết ✔, Bầu cua tôm cá (xu ảo) ✔, Ghép đôi Valentine ✔, Noel giao quà ✔, Halloween nhặt kẹo ✔ (còn: gói bánh chưng, xếp người tuyết, nhà ma…)
- [ ] **Công chúa / Con gái / Chú khỉ buồn / Trẻ em** (nhóm bé)
- [ ] **Game Anime, Naruto, Pokemon, Pikachu (nối thú), Minecraft, Lego, 3D**
  *(lưu ý bản quyền: dùng ý tưởng/phong cách gần gũi, không dùng tên/hình nhân vật có bản quyền)*

### Loại khác
- [x] **Phòng thủ tháp** ✔, **Câu cá** ✔ (còn: đế chế, chiến binh, săn bắn, đột kích)
- [ ] **Âm nhạc / Kim cương / Chơi cờ (thêm cờ vây, cờ thú, cờ cá ngựa)**
- [x] **Giải đố IQ vui** ✔ (còn: game văn phòng giờ nghỉ, thêm game 2 người kiểu Y8)

### Đề xuất hệ thống thể loại (khi thêm nhiều game)
- [ ] Tab thể loại cuộn ngang có icon (thay chip hiện tại), thêm nhãn **Game Hot / Game Hay / Game Mới** lọc nhanh giống ảnh tham khảo.
- [ ] Mỗi game có nhiều thể loại (tag) thay vì một `cat`.
- [ ] Đo lượt chơi theo game (Firebase `stats/games`) để tự xếp "Hot / Hay".

## 🧰 Tiện ích mới đã thêm (tháng 10/2026)
- [x] Sổ chi tiêu · Theo dõi thói quen · Tính vay & tiết kiệm · Máy đếm nhịp (`js/tools-new.js`)
- [ ] Ý tưởng tiếp: mã QR, đổi tiền tệ (cần nguồn tỷ giá miễn phí), lịch âm, nhắc uống nước, đếm calo, ghi chú giọng nói.

## 👩‍🌾 Avatar nông trại – bản 2, 3 (MVP đã xong)
MVP (`js/games-avatarfarm.js`): nhân vật tuỳ biến, 8 cây, cấp độ, cửa hàng đồ, nhiệm vụ hằng ngày, điểm danh, lưu `localStorage`.
- [ ] Vật nuôi (gà, bò, lợn): cho ăn, thu trứng/sữa; thêm thành tựu.
- [ ] Trang trí kéo thả (hàng rào, cây cảnh, nhà kho) và thêm đồ avatar theo mùa lễ.
- [ ] Bộ sprite đẹp hơn (CC0 hoặc ảnh do chủ cung cấp) thay hình vẽ bằng canvas/emoji.
- [ ] Lưu đám mây Firebase `farms/<uid>`, ghé thăm bạn bè, bảng xếp hạng tuần (cần Rules mới + chống gian lận cơ bản).

## 🏘️ Làng Nông Vui – đã làm (tham khảo ý tưởng cơ chế từ game trồng trọt/làng phổ biến, KHÔNG dùng hình ảnh hay tên của họ)
- [x] Giai đoạn đầu: trồng rau, cây ăn quả (táo, cam, xoài thu nhiều lần), nuôi gà/vịt/bò/lợn/cừu, bán sản phẩm.
- [x] Sau 30 phút chơi: xây & trang trí nhà, câu cá, đua xe, cờ tỷ phú (3 máy), cày xu tự động, trò chơi có sẵn (thưởng xu theo điểm), thăm hàng xóm.
- [ ] Làng 3D/2.5D, thú cưng, sự kiện theo mùa, bản đồ nhiều khu, nhiệm vụ cốt truyện.
- [ ] Hàng xóm: nhắn tin/tặng quà, hái giúp, bảng xếp hạng tuần; cờ tỷ phú chơi online nhiều người thật.
- [ ] Đua xe nhiều người, đua kart 3D; bộ sprite đẹp hơn.

## Kế hoạch các trang riêng (GitHub Pages) – cập nhật 10/2026
Đã làm bản đầu trong GameVui (có thể tách ra repo riêng): Bé học cửu chương (#13), Lập trình khối lệnh (#14), cờ vua/cờ tướng (mp-chess, mp-cotuong), nông trại (Làng Nông Vui), game 3D (Xây Khối 3D, Rubik).
Chưa làm: võ đường (#1), cổng AIGame3D (#2), nông trại vượt thời gian (#5), hội nhóm vs zombie (#6), nhảy Audition (#7), bóng đá online (#8), TeamFarmy (#9), Xôi Vinh (#10, cần backend + pháp lý), rao vặt (#11), game kiểu CS (#12, cần máy chủ thời gian thực).
Ràng buộc: GitHub Pages chỉ tĩnh – phần thời gian thực/thanh toán cần Firebase/Supabase/Cloudflare Workers hoặc nền tảng khác.

## 📖 Story (trang kể chuyện) – đã làm
- [x] CMS tab "Câu chuyện": soạn bằng khối, xem thử trực tiếp (máy tính/điện thoại), xuất bản/nháp, slug riêng duy nhất, đổi slug, xoá; trang công khai `story.html?s=<slug>` + danh sách + `/story/<slug>` (qua 404.html).
- [ ] Tải ảnh lên (hiện chỉ dán link https; cần kho ảnh ngoài hoặc Firebase Storage).
- [ ] Lịch sử phiên bản/khôi phục, hẹn giờ xuất bản, thống kê lượt xem từng story.
- [ ] Thêm khối: bản đồ, so sánh trước/sau, câu hỏi tương tác; nhúng video YouTube/Vimeo (cân nhắc bản quyền).
- [ ] Link rút gọn thật (không qua 404) nếu chuyển sang tên miền riêng/Cloudflare.
- [ ] **Nhớ publish lại `database.rules.json`** (có nhánh `stories`) trên Firebase Console trước khi dùng.

## 🪘 Tích Đức Online – đã làm / chưa làm
- [x] Gõ mõ, cảnh giới, thỉnh chuông, quẻ, cửa hàng, hồ cá, nhạc nền, lịch âm + Hoàng đạo.
- [ ] Bảng xếp hạng (cần Firebase + Rules chống gian lận), Tâm Viên/Tưởng niệm (thắp nến), trò chơi nhỏ, phòng tu tập cùng bạn bè.
- [ ] Âm thanh mõ/chuông thật (hiện tổng hợp bằng WebAudio), giọng đọc kinh, nhắc nhở hằng ngày, đồ hoạ tượng đẹp hơn do chủ cung cấp.
- [x] Trang Tích đức giao diện sáng (`#/tool/accumulating-merit`) + menu riêng. [ ] Bảng xếp hạng toàn cầu, đồng bộ công đức với game Tích Đức Online (hiện 2 lưu trữ riêng), tạo thiệp có ảnh nền đẹp hơn.

## 🎓 Claude How To (/claude-learning) – đã làm / chưa làm
- [x] Trang học riêng: 10 bài + lộ trình + tham khảo nhanh + danh mục (tiếng Việt, sơ đồ SVG dựng sẵn), tìm kiếm, tiến độ, tự đánh giá, lộ trình AI/mobile/web/SA, file mẫu, tải bản offline .html.
- [ ] Bản EPUB tải về (chưa có công cụ dựng EPUB ở môi trường này), bản tiếng Anh/Trung/Nhật, bài kiểm tra cuối mỗi module, đồng bộ tiến độ qua tài khoản.
- [ ] Cập nhật nội dung khi kho gốc thay đổi: chạy lại `tools/claude-learning/build.cjs`.

## 🦖 Phiêu lưu Tiếng Anh 10 – đã làm / chưa làm
- [x] Game phiêu lưu (bản đồ, mini boss, boss cuối), 23 bộ đề/230 câu Tiếng Anh 10, thầy cô tạo đề riêng (dán/tải .txt .csv .json) và gửi link giao bài, chứng chỉ PNG + mã hoàn thành.
- [ ] Mở rộng ngân hàng đề (mục tiêu 100 bộ), thêm Toán/Tiếng Việt, lớp 11–12; nên nhờ giáo viên rà soát đáp án.
- [ ] Nhập đề từ Word/Excel (.docx/.xlsx), bảng kết quả cho lớp (cần Firebase), nhiều nhân vật/bối cảnh, giọng đọc tốt hơn, chế độ kiểm tra giới hạn thời gian.

## Ma Sói · Lời Nguyền Làng Sương (online)
- [x] 5–16 người + bot, 6 vai, đủ pha đêm/bình minh/hội đồng/bỏ phiếu/thợ săn, Sói thì thầm, ghi chú nghi ngờ
- [x] Giao diện phòng chờ theo ảnh thiết kế chủ gửi (12/2026)
### Phiên bản 2 (mục tiêu chủ đề xuất 12/2026)
- [x] Nhân vật 3D có hoạt ảnh riêng, máy quay tự do quanh làng, nhà cổ/đình/nghĩa địa/rừng tre/mưa, ngày đêm, âm thanh môi trường
- [x] Sói có kênh thì thầm riêng ban đêm (chữ) · thống kê + 8 ván gần nhất lưu trên máy
- [ ] Giọng quản trò AI có cảm xúc (hiện dùng giọng tiếng Việt có sẵn trên máy; cần dịch vụ giọng nói + khoá API hoặc máy chủ VieNeu)
- [ ] Voice riêng cho bầy Sói ban đêm
- [ ] Tài khoản + lịch sử trên mạng + bảng xếp hạng (cần thêm Rules Firebase; điểm phải do máy chủ chấm mới chống gian lận)
- [x] Máy chủ WebSocket riêng làm quản trò (`server/masoi`, Cloudflare miễn phí) — đã viết và thử cục bộ
- [ ] Chủ dự án triển khai lên Cloudflare rồi điền địa chỉ vào `js/server-config.js`
- [ ] Chưa thử với Firebase thật / nhiều điện thoại thật
- [ ] Có thể thêm: âm thanh, bot biết "nói" trong chat, chế độ luyện một mình

## 🌧️ Lofi Studio (app/lofistudio, chạy trên trình duyệt)
- [x] Ảnh nền người dùng tải lên (lưu IndexedDB), vẽ vùng cửa sổ, 10 hiệu ứng hạt + 4 ánh sáng (chớp kèm sấm khớp lịch), đồng hồ đếm ngược, logo huyenit, tiêu đề, nhạc lặp crossfade + tiếng mưa/gió/sóng/lò sưởi tổng hợp, EQ/reverb/compressor, xuất MP4 tới 10 phút bằng WebCodecs (dự phòng MediaRecorder).
- [x] Bản 2: sao lấp lánh + sương mù, tiếng đĩa than/quán cà phê/gõ phím, đồng hồ Pomodoro (có chuông), zoom chậm, 4 mẫu mới, mẫu của riêng bạn, lưu/mở dự án .json.
- [ ] Tạo ảnh nền bằng AI (để sau theo yêu cầu chủ), ghi thẳng ra đĩa (File System Access) để vượt 10 phút, âm thanh AAC khi trình duyệt có bộ mã hoá (headless chỉ có Opus), thử trên Chrome/điện thoại thật.

## ✂️ Tách video (app/videosplit, chạy trên trình duyệt)
- [x] Điền số giây cho từng đoạn, chia mỗi N giây / K phần đều, bắt đầu từ giây X, đoạn cuối lấy phần còn lại; chế độ Nhanh (sao chép, không mất chất lượng) và Mã hoá lại; tải từng đoạn, ZIP, hoặc lưu thẳng vào thư mục.
- [ ] Nhập mốc theo thời gian (mm:ss) thay vì số giây, đoạn không liền nhau/chồng nhau, tách theo chương/cảnh tự động, hiện ảnh thu nhỏ từng đoạn, thử trên file nhiều GB/HEVC/Safari/Firefox.

## ✂️ Cắt lặng Studio (app/talkcut, chạy trên trình duyệt)
- [x] Tự cắt khoảng lặng (ngưỡng tự động/thủ công, chừa trước/sau), phụ đề từ .srt/.vtt có từ nhấn, text hook, khung 9:16/16:9/1:1/4:5 nền mờ, chỉnh vùng cắt bằng chuột trên sóng âm, xuất hàng loạt hoặc ghép thành 1, ZIP.
- [ ] Tự nghe-chép phụ đề (cần mô hình nhận dạng giọng nói chạy trong trình duyệt hoặc API của người dùng), tự cắt "ờ, ừm" và câu nói lặp, tự né mặt/sản phẩm, sticker + hiệu ứng, xem lại chữ trước khi xuất, giữ tông khi đổi tốc độ, ghi thẳng ra đĩa cho video dài, thử Chrome thật/điện thoại.

## 🎛️ Remix Lab (app/remixlab, chạy trên trình duyệt)
- [x] Đổi tông độc lập với tốc độ (AudioWorklet tự viết), EQ + bộ lọc DJ + saturation + echo theo nhịp + reverb + 8D + đĩa than + stereo, 10 preset + preset riêng + mã chia sẻ, vòng lặp A–B, phổ + vu-mét, dò BPM, A/B bản gốc, xuất WAV 16/24-bit nhanh hơn thời gian thực.
- [ ] Xuất MP3/AAC, tách giọng/nhạc cụ bằng AI, xếp chồng nhiều bài (DJ crossfade), tự khớp nhịp 2 bài, thử file dài/Safari/Firefox và nghe thực tế chất lượng dịch tông.

## 🍜 Hủ Tiếu Gõ 3D – Đêm Sài Gòn (games/hutieugo)
- [x] Phố đêm 3D (nhà phố gạch men, xe hủ tiếu gõ, bàn inox + ghế đỏ, xe tay ga, biển tên đường, dây điện, xe máy chạy), nhân vật hoạt hình dựng bằng code (8 kiểu, mắt chớp, biểu cảm), khách tự tới/gọi món/chờ/ăn/trả tiền/bỏ đi, nấu theo bước (sợi, trụng vùng xanh, topping, rau, chan nước lèo), tiền + boa + uy tín, gõ mõ hút khách, đêm 18:00–24:00, chợ nguyên liệu + 7 nâng cấp, lưu máy, WASD + cảm ứng.
- [x] Bản 2: nấu chi tiết 6 bước (trụng, xóc ráo, topping, chan nước lèo tới vạch, rau) có tô 3D xem trước; ca bán chiều → hoàng hôn → đêm (mặt trời, bóng dài, đèn bật dần); mưa theo lịch có dự báo, đất ướt phản chiếu, sấm sét, khách cầm dù, nâng cấp bạt che mưa.
- [x] Bản 3: cảnh dựng lại giống ảnh mẫu (gạch men nổi khối, xe tủ gỗ tranh kính, bàn xếp, ghế vuông, Vespa), màn hình đầu dạng mô hình diorama; sửa lỗi di chuyển (FPS thấp đi chậm, cần ảo bị kẹt, xuyên ghế).
- [ ] Bản sau: khách có tính cách/yêu cầu đặc biệt hơn, mở rộng xe thành tiệm, thuê nhân viên tự bưng, trang trí tự chọn, góc nhìn thứ nhất, bảng xếp hạng online; thử trên GPU/điện thoại thật, cân bằng kinh tế.

## 🥙 Kebab Corner 3D (games/kebab3d, một file HTML)
- [x] Cây thịt doner xoay nướng theo múi (sống → vàng → cháy), lạng bằng dao kéo tay/nút giữ, khay thịt nguội dần; làm bánh mì / cuốn / hộp, máy ép, 6 loại rau, 3 sốt, gói, nước; khách 3D 5 tính cách, đơn + chấm điểm + boa + uy tín; ca 10–22h, ngày đêm ngoài phố; chợ + 6 nâng cấp; máy tính + điện thoại.
- [ ] Mô hình người quang thực (GLB), nhân viên phụ, khách đặt qua app giao hàng, sự kiện cuối tuần, bảng xếp hạng online, thử GPU/điện thoại thật và cân bằng kinh tế.

## 🧍 Nhân vật người thật trong game 3D
- [x] Sài Gòn Du Ký, Đà Lạt Phố Hội, Kebab Corner, Phố Đêm, VIBEVERSE dùng 4 người thật (12/2026).
- [ ] Hủ Tiếu, Lên Chùa, Ma Sói: chờ chủ chọn (cần model phù hợp: người già, trẻ em, áo lam).

## 🏸 Cầu Lông 3D (games/caulong3d)
- [x] Vận động viên bản 3 (12/2026): 4 model thật của 3DLabTools (Hùng, Minh, Linh, Thảo), gắn xương để đánh cầu; camera điện thoại dọc gần hơn.
- [x] Giao diện bản 2 (12/2026): phong cách truyền hình giải đấu, 4 vận động viên toàn thân dựng bằng Blender, màn VS, bảng điểm có chân dung, tốc độ cú đập, màn kết thúc có cúp + thống kê.
- [x] Đấu máy 3 mức + online 1–1 (mã sân, ghép nhanh, đấu lại), model Blender, điện thoại.
- [ ] Thử với Firebase thật / 2 điện thoại thật; cân độ khó máy với người thật.
- [ ] Đánh đôi, chat/biểu cảm, bảng xếp hạng.
