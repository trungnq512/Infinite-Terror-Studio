import fs from 'fs';
import path from 'path';

const now = new Date();
const day = String(now.getDate()).padStart(2, '0');
const month = String(now.getMonth() + 1).padStart(2, '0');
const year = now.getFullYear();
const formattedDate = `${day}-${month}-${year}`;

const packageJsonPath = path.resolve(process.cwd(), 'package.json');
let version = '2.1.2';

try {
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
  version = packageJson.version || '2.1.2';
} catch (err) {
  console.warn('Could not read package.json version, falling back to v2.1.2');
}

const changelogDir = path.resolve(process.cwd(), 'changelog');
if (!fs.existsSync(changelogDir)) {
  fs.mkdirSync(changelogDir, { recursive: true });
}

const targetFileName = `changelog-${formattedDate}-${version}.md`;
const targetFilePath = path.join(changelogDir, targetFileName);

const args = process.argv.slice(2);
let content = '';

if (args.length > 0) {
  content = args.join(' ');
} else {
  // Look for pending-changelog.md in root
  const pendingPath = path.resolve(process.cwd(), 'pending-changelog.md');
  if (fs.existsSync(pendingPath)) {
    content = fs.readFileSync(pendingPath, 'utf-8').trim();
    fs.unlinkSync(pendingPath);
    console.log(`Successfully read and cleared pending-changelog.md.`);
  } else {
    // Check pending-changes.txt as fallback
    const pendingTxtPath = path.resolve(process.cwd(), 'pending-changes.txt');
    if (fs.existsSync(pendingTxtPath)) {
      content = fs.readFileSync(pendingTxtPath, 'utf-8').trim();
      fs.unlinkSync(pendingTxtPath);
      console.log(`Successfully read and cleared pending-changes.txt.`);
    }
  }
}

if (!content) {
  console.log('\n--- Infinite Terror Studio Changelog Helper ---');
  console.log('No pending changelog content or CLI arguments found.');
  console.log('Creating a standard template in pending-changelog.md...');
  
  const template = `# Changelog: Infinite Terror Studio (Vô Hạn Khủng Bố)
**Ngày ghi nhận:** ${formattedDate}  
**Phiên bản:** ${version}  
**Mục tiêu cập nhật:** [Tóm tắt mục tiêu chính của bản cập nhật này]

---

## 1. [Tính năng mới / Cải tiến 1]
- **[Chi tiết cải tiến 1.1]:** [Mô tả chi tiết hoạt động]
- **[Chi tiết cải tiến 1.2]:** [Mô tả chi tiết hoạt động]

## 2. [Tính năng mới / Cải tiến 2]
- **[Chi tiết cải tiến 2.1]:** [Mô tả chi tiết hoạt động]
- **[Chi tiết cải tiến 2.2]:** [Mô tả chi tiết hoạt động]

## 3. Bảo Toàn Giao Diện & Quy Chuẩn (UI Preservation)
- Tuân thủ 100% các nguyên tắc bảo toàn UI trong \`AGENTS.md\`: không thay đổi bố cục tổng thể, bảo vệ các widget đã được khóa.
`;
  
  fs.writeFileSync(path.resolve(process.cwd(), 'pending-changelog.md'), template, 'utf-8');
  console.log('Template created successfully!');
  console.log('Instructions:\n  1. Edit "pending-changelog.md" in the root directory.\n  2. Re-run this script to automatically compile and push your changes.\n  3. Or pass a message directly: "npx tsx scripts/update-changelog.ts your change description"\n');
  process.exit(0);
}

let fileBody = '';
if (content.startsWith('#')) {
  // If the content is already markdown-formatted, use it directly
  fileBody = content;
} else {
  // Otherwise, wrap it in a beautiful, structured changelog template
  fileBody = `# Changelog: Infinite Terror Studio (Vô Hạn Khủng Bố)
**Ngày ghi nhận:** ${formattedDate}  
**Phiên bản:** ${version}  
**Mục tiêu cập nhật:** Cập nhật kỹ thuật tự động.

---

## 1. Chi Tiết Thay Đổi (Technical Updates)
- **Cập nhật hệ thống:** ${content}

## 2. Bảo Toàn Giao Diện & Quy Chuẩn (UI Preservation)
- Tuân thủ 100% các nguyên tắc bảo toàn UI trong \`AGENTS.md\`: bảo mật các widget đã khóa, giữ nguyên bố cục màn hình và các thiết lập hiển thị.
`;
}

fs.writeFileSync(targetFilePath, fileBody, 'utf-8');
console.log(`\n🎉 Changelog pushed successfully to: changelog/${targetFileName}\n`);
