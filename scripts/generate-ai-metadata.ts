import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const CACHE_FILE = path.resolve(process.cwd(), 'docs-metadata-cache.json');

interface CacheEntry {
  title: string;
  text: string;
  tags: string[];
  entities: string[];
  updatedAt: string;
}

// Simple heading-based markdown chunker (matches both runtime and legacy style)
function parseFileToChunks(filePath: string, filename: string): Array<{ title: string; text: string }> {
  try {
    const rawContent = fs.readFileSync(filePath, 'utf-8');
    const lines = rawContent.split(/\r?\n/);
    const chunks: Array<{ title: string; text: string }> = [];

    let currentTitle = filename.replace(/\.(md|txt)$/i, '');
    let currentLines: string[] = [];

    const saveSection = () => {
      const text = currentLines.join('\n').trim();
      if (text.length >= 30) {
        chunks.push({
          title: currentTitle.slice(0, 120).trim(),
          text: text.slice(0, 1500),
        });
      }
      currentLines = [];
    };

    for (const line of lines) {
      const trimmed = line.trim();
      if (line.match(/^#{1,3}\s+/) || (trimmed === '---' && currentLines.length > 5)) {
        saveSection();
        if (line.match(/^#{1,3}\s+/)) {
          currentTitle = line.replace(/^#{1,3}\s+/, '').trim();
        }
      } else {
        currentLines.push(line);
      }
    }
    saveSection();

    return chunks;
  } catch (err) {
    console.error(`Error reading ${filePath}:`, err);
    return [];
  }
}

async function callGemini(prompt: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
      systemInstruction: {
        parts: [{ text: 'YÊU CẦU BẮT BUỘC KHÔNG THỂ VI PHẠM: Phản hồi BẮT BUỘC BẮT ĐẦU bằng dấu "{" và KẾT THÚC bằng dấu "}". BẮT BUỘC chỉ trả về duy nhất một JSON object hợp lệ, tuyệt đối không xuất văn bản tự do, không xuất vai trò roleplay, không xuất bullet points và không bọc markdown.' }]
      }
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gemini API failed with status ${response.status}: ${text}`);
  }

  const data: any = await response.json();
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Empty response from Gemini');
  }
  return rawText;
}

function getSha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

async function run() {
  if (!GEMINI_API_KEY) {
    console.error('Error: GEMINI_API_KEY is not defined in the environment.');
    process.exit(1);
  }

  console.log('--- Infinite Terror AI Metadata Generator ---');
  console.log('Scanning document folders...');

  const rootDocsDir = path.resolve(process.cwd(), 'docs');
  const runtimeDocsDir = path.join(rootDocsDir, 'runtime-docs');
  const legacyDir = path.join(rootDocsDir, 'legacy-reference-not-for-runtime');

  const filesToProcess: Array<{ path: string; name: string }> = [];

  const addFilesFromDir = (dir: string) => {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isFile()) {
          filesToProcess.push({ path: fullPath, name: file });
        }
      }
    }
  };

  addFilesFromDir(runtimeDocsDir);
  addFilesFromDir(legacyDir);

  // Ingest any files directly in the root docs directory as well
  if (fs.existsSync(rootDocsDir)) {
    const rootFiles = fs.readdirSync(rootDocsDir);
    for (const file of rootFiles) {
      const fullPath = path.join(rootDocsDir, file);
      if (fs.statSync(fullPath).isFile() && (file.endsWith('.md') || file.endsWith('.txt'))) {
        filesToProcess.push({ path: fullPath, name: file });
      }
    }
  }

  console.log(`Found ${filesToProcess.length} files to scan.`);

  // Load existing cache
  let cache: Record<string, CacheEntry> = {};
  if (fs.existsSync(CACHE_FILE)) {
    try {
      cache = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'));
      console.log(`Loaded ${Object.keys(cache).length} existing cache entries.`);
    } catch (e) {
      console.warn('Failed to parse existing cache file. Starting fresh.');
    }
  }

  const allChunks: Array<{ title: string; text: string; filename: string; hash: string }> = [];

  for (const file of filesToProcess) {
    const fileChunks = parseFileToChunks(file.path, file.name);
    for (const chunk of fileChunks) {
      const hash = getSha256(chunk.title + '\n' + chunk.text);
      allChunks.push({
        ...chunk,
        filename: file.name,
        hash,
      });
    }
  }

  console.log(`Extracted ${allChunks.length} chunks from files.`);
  let newExtractions = 0;

  for (let i = 0; i < allChunks.length; i++) {
    const chunk = allChunks[i];
    console.log(`[${i + 1}/${allChunks.length}] Processing "${chunk.title}" from ${chunk.filename}...`);

    if (cache[chunk.hash]) {
      console.log(`  -> Cached entry found: [Tags: ${cache[chunk.hash].tags.join(', ')}] [Entities: ${cache[chunk.hash].entities.length} items]`);
      continue;
    }

    // Call Gemini API to extract
    const prompt = `Bạn là Trợ lý AI chuyên phân tích tài liệu và xây dựng đồ thị tri thức RAG cho game Thế Giới Vô Hạn (Infinite World).
Hãy phân tích kỹ nội dung phần tài liệu dưới đây (Tiêu đề: "${chunk.title}", Nguồn từ file: "${chunk.filename}"):

---
${chunk.text}
---

Nhiệm vụ:
1. Trích xuất danh sách tất cả các thực thể (entities / key phrases / terms / concepts) đặc trưng xuất hiện trong văn bản (Ví dụ: "Chủ Thần", "Điểm thưởng", "Chi tiết phụ tuyến", "Khóa gen", "T-Virus", "Zombie", "The Hive", "Red Queen", v.v.). Chỉ trả về tên thực thể/thuật ngữ cụ thể (viết hoa chữ cái đầu nếu là tên riêng/thuật ngữ quan trọng), không giải thích dông dài.
2. Gán các tag phân loại phù hợp (ví dụ: "system_prompt", "canon_rule", "rules", "lord_god", "mission", "contract", "lore", v.v.).

Hãy trả về duy nhất một đối tượng JSON có cấu trúc chính xác như sau:
{
  "entities": ["Tên thực thể 1", "Tên thực thể 2", ...],
  "tags": ["tag_1", "tag_2", ...]
}`;

    try {
      const responseText = await callGemini(prompt);
      const parsed = JSON.parse(responseText);

      const entities = Array.isArray(parsed?.entities) 
        ? parsed.entities.map((e: any) => String(e).trim()).filter(Boolean)
        : [];
      
      const tags = Array.isArray(parsed?.tags)
        ? parsed.tags.map((t: any) => String(t).trim().toLowerCase()).filter(Boolean)
        : [];

      cache[chunk.hash] = {
        title: chunk.title,
        text: chunk.text,
        tags,
        entities,
        updatedAt: new Date().toISOString(),
      };

      newExtractions++;
      console.log(`  -> AI Extracted tags: [${tags.join(', ')}] and ${entities.length} entities.`);
      
      // Save cache iteratively in case of crash/rate limits
      fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2), 'utf-8');

      // Small delay to prevent hitting rate limits
      await new Promise(resolve => setTimeout(resolve, 800));
    } catch (err: any) {
      console.error(`  -> Failed to process chunk "${chunk.title}":`, err.message);
    }
  }

  console.log(`Generation completed. New extractions: ${newExtractions}. Total cached entries: ${Object.keys(cache).length}`);
}

run().catch(console.error);
