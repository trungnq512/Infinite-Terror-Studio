const fs = require('fs');
let content = fs.readFileSync('src/app/features/new-campaign/new-campaign.component.ts', 'utf8');
content = content.replace('this.showPopup("❌ Lỗi kiểm tra vật phẩm bằng AI. Vui lòng thử lại sau.");\\n        this.isValidatingItem.set(false);\\n        return;', 'this.showPopup("❌ Lỗi kiểm tra vật phẩm bằng AI. Vui lòng thử lại sau.");\n        this.isValidatingItem.set(false);\n        return;');
fs.writeFileSync('src/app/features/new-campaign/new-campaign.component.ts', content);
