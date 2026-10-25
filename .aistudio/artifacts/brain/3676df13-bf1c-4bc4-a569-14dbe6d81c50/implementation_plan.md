# Kế hoạch điều chỉnh & Khắc phục lỗi Gọi sai Model (Strict Model Adherence Plan)

## 1. Kết quả quét toàn diện mã nguồn (Full Codebase Scan Findings)

Sau khi quét toàn bộ các file tại `/src/server` và `/src/app`, nguyên nhân hiện tượng chọn `gemini-3.5` nhưng hệ thống vẫn xuất hiện `gemini-3.6` cùng vòng lặp thử lại `3/6 sau 4658ms` được làm sáng tỏ qua 4 điểm mấu chốt sau:

### Điểm 1: Cơ chế tự ý chuyển đổi model dự phòng (Model Fallback Array) trong `ai-provider-runner.service.ts`
- Tại các dòng 84–96 của `src/server/services/ai-provider-runner.service.ts`, code đang có mảng `candidateModels` tự động bổ sung model thay thế:
  ```ts
  const candidateModels = [activeModelId];
  if (cleanModel.includes('flash') && !cleanModel.includes('lite')) {
    const liteFallback = cleanModel.includes('3.8') ? 'gemini-3.1-flash-lite' : 'gemini-2.5-flash-lite';
    candidateModels.push(liteFallback);
  }
  ```
- **Hệ quả**: Khi key gặp sự cố hoặc quota, runner tự động kích hoạt vòng lặp chuyển sang model khác mà người dùng không hề mong muốn.
- **Yêu cầu của người dùng**: *"provider select the model, that model will be the only settings for getting API call to"*. Tuyệt đối không được có mảng fallback model hay cơ chế tự ý đổi sang model khác.

### Điểm 2: Thiết lập danh sách model mặc định & Cơ chế ghi đè trong `settings.component.ts`
- Tại dòng 82 của `src/app/features/settings/settings.component.ts`:
  ```ts
  google: ['gemini-flash-latest', 'gemini-3.6-flash', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-pro']
  ```
  Trong danh sách model mặc định này, `gemini-3.6-flash` đang được cấu hình sẵn trong khi `gemini-3.5-flash` lại chưa có mặt.
- Tại hàm `testConnection()` (dòng 248):
  ```ts
  modelId: nextModels.includes(testProfile.modelId) ? testProfile.modelId : (nextModels[0] ?? testProfile.modelId)
  ```
  Nếu người dùng nhập hoặc chọn một model chưa kịp tải về danh mục hoặc chuỗi tên lệch nhẹ (ví dụ `gemini-3.5`), `testConnection` tự động đổi `modelId` về `nextModels[0]` (chính là model mặc định đầu tiên hoặc `gemini-3.6-flash`) và lưu lại vào profile của người dùng!

### Điểm 3: Nguyên nhân chuỗi log báo `model: gemini-3.6-flash` từ Google API
- Khi ứng dụng gửi request chính xác tới `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent`, Google Generative Language API (bản Free Tier) gom chung hạn mức request miễn phí (20 req/ngày) vào metric nội bộ của Google là `model: gemini-3.6-flash` (`Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-3.6-flash`).
- Đồng thời, trình xử lý lỗi trước đây nhận diện nhầm thông báo lỗi chứa cụm từ quota / high demand thành lỗi tạm thời (transient overload), dẫn đến vòng lặp thử lại vô ích `Tự động thử lại lần 3/6 sau 4658ms...` trên cùng một key đã cạn kiệt hạn ngạch, thay vì chuyển ngay sang API key tiếp theo hoặc dừng lại thông báo rõ ràng cho người dùng.

### Điểm 4: Các vị trí gán giá trị mặc định cứng (Hardcoded Fallbacks) rải rác
- Tại `src/server/app-logic.ts` (dòng 357): `modelId: modelId || 'gemini-3.8-flash'`.
- Tại `src/app/core/services/tactical-map.service.ts` (dòng 43): `modelId: profile?.modelId || 'gemini-3.8-flash'`.
- Các giá trị cứng này có nguy cơ ghi đè nếu dữ liệu truyền lên bị khuyết thiếu.

---

## 2. Kế hoạch triển khai khắc phục (Detailed Implementation Steps)

### Bước 1: Tuân thủ tuyệt đối mô hình được chọn (Strict Single-Model Enforcement)
- **File**: `src/server/services/ai-provider-runner.service.ts`
- **Hành động**:
  1. Loại bỏ hoàn toàn mảng `candidateModels` và toàn bộ logic tự động suy luận model thay thế (`liteFallback`, `stdFallback`).
  2. Khẳng định `const targetModel = activeModelId;` là model duy nhất và độc tôn cho toàn bộ request của lượt gọi đó.
  3. Chỉ cho phép luân chuyển qua danh sách **API Keys** (`geminiKeys[keyIdx]`) của chính model đó khi key trước bị lỗi HTTP 429 / Quota Exceeded. Tuyệt đối không bao giờ đổi model.

### Bước 2: Tối ưu hóa xử lý lỗi Quota & Luân chuyển Key tức thì (Instant Key Rotation)
- **File**: `src/server/services/ai-provider-runner.service.ts`
- **Hành động**:
  1. Khi Google API trả về HTTP 429 hoặc thông báo chứa `quota`, `resource_exhausted`, `free_tier_requests`:
     - Nhận diện ngay lập tức đây là lỗi cạn Quota.
     - **Không thử lại vô ích (zero delay retry)** trên key này (bỏ hoàn toàn vòng lặp 6 lần retry sau 4658ms).
     - Lập tức chuyển sang Key tiếp theo trong danh sách đã cấu hình của người dùng.
  2. Nếu toàn bộ danh sách Key đều cạn Quota: Trả về lỗi rõ ràng và chuẩn xác:
     `Mô hình [Tên Model đã chọn] đã cạn kiệt Quota trên toàn bộ các API Key đã cấu hình. Vui lòng bổ sung thêm API Key trong Cài Đặt hoặc đợi Google cấp lại hạn mức.`

### Bước 3: Cập nhật Danh mục Model & Khóa chống đổi Model trong Settings
- **File**: `src/app/features/settings/settings.component.ts`
- **Hành động**:
  1. Cập nhật `fallbackModelsByProvider.google` để bao gồm `gemini-3.5-flash`, `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.5-flash-lite`, `gemini-flash-latest`.
  2. Sửa hàm `testConnection()` và `buildModelOptions()`:
     - Luôn giữ nguyên `testProfile.modelId` do người dùng thiết lập; tuyệt đối không tự động gán đè về `nextModels[0]`.
     - Cho phép người dùng nhập bất kỳ model ID tùy chỉnh nào hợp lệ mà không bị hệ thống ép buộc xóa hoặc đổi sang model khác.

### Bước 4: Xóa bỏ triệt để các Fallback Model Hardcoded
- **File**: `src/server/app-logic.ts` và `src/app/core/services/tactical-map.service.ts`
- **Hành động**:
  - Loại bỏ các chuỗi `'gemini-3.8-flash'` gán cứng.
  - Sử dụng trực tiếp `modelId` từ profile hiện hành; nếu request thiếu modelId, báo lỗi rõ ràng yêu cầu người dùng chọn Model trong Cài Đặt thay vì tự tiện gọi một model khác.

### Bước 5: Bảo toàn tuyệt đối Giao diện (UI Lock Compliance)
- Tuân thủ quy định tại `<RULE[AGENTS_md]>`:
  - Không thay đổi layout hay cấu trúc styling của UI.
  - Widget "Từ điển & Quan hệ" ở sidebar tiếp tục ẩn (`*ngIf="false"`).
  - Giữ nguyên bố cục lưới Quick Panel 2 cột và các thông báo Chủ Thần.

---

## 3. Kế hoạch kiểm thử & Xác thực (Verification Plan)

1. **Kiểm tra luồng truyền Model ID**:
   - Chọn `gemini-3.5-flash` trong Cài đặt Provider.
   - Bấm "Kiểm tra kết nối" -> Đảm bảo `modelId` vẫn giữ nguyên là `gemini-3.5-flash`.
   - Lưu cấu hình -> Gửi hành động chơi lượt -> Kiểm tra console server xác nhận URL gọi đến Google API là:
     `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent`
2. **Kiểm tra hành vi khi gặp 429 Quota Exceeded**:
   - Xác nhận hệ thống luân chuyển tức thì sang API key tiếp theo nếu có nhiều key.
   - Xác nhận hệ thống không thực hiện vòng lặp thử lại 6 lần vô ích và không tự động nhảy sang bất kỳ model nào khác.
3. **Kiểm thử Biên dịch & Lint**:
   - Chạy `lint_applet` và `compile_applet` để xác nhận toàn bộ dự án biên dịch thành công 100%.
