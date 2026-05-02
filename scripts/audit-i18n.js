import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

console.log("=========================================");
console.log("       StudyNest i18n Audit Script       ");
console.log("=========================================\n");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const baseDir = path.join(__dirname, '..');
const enPath = path.join(baseDir, 'src/i18n/translations/en');
const arPath = path.join(baseDir, 'src/i18n/translations/ar');
const srcPath = path.join(baseDir, 'src');

if (!fs.existsSync(enPath) || !fs.existsSync(arPath)) {
  console.error("❌ Error: Translation directories not found.");
  process.exit(1);
}

// 1. Read Dictionaries
const readDirKeys = (dirPath) => {
  const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.ts') && f !== 'index.ts');
  const allKeys = new Set();
  const regex = /(['"])(.+?)\1\s*:/g;
  
  files.forEach(file => {
    const content = fs.readFileSync(path.join(dirPath, file), 'utf8');
    let match;
    while ((match = regex.exec(content)) !== null) {
      allKeys.add(match[2]);
    }
  });
  return allKeys;
};

const enKeys = readDirKeys(enPath);
const arKeys = readDirKeys(arPath);

let hasErrors = false;
let hasWarnings = false;

// 2. Verify Parity
console.log("1. Checking Translation Parity...");
const enCount = enKeys.size;
const arCount = arKeys.size;

console.log(`   English Keys: ${enCount}`);
console.log(`   Arabic Keys : ${arCount}`);

const missingInAr = Array.from(enKeys).filter(k => !arKeys.has(k));
const missingInEn = Array.from(arKeys).filter(k => !enKeys.has(k));

if (missingInAr.length > 0) {
  console.error(`❌ Found ${missingInAr.length} keys in English but missing in Arabic:`);
  console.error(`   ${missingInAr.slice(0, 10).join(', ')}${missingInAr.length > 10 ? '...' : ''}`);
  hasErrors = true;
}

if (missingInEn.length > 0) {
  console.error(`❌ Found ${missingInEn.length} keys in Arabic but missing in English:`);
  console.error(`   ${missingInEn.slice(0, 10).join(', ')}${missingInEn.length > 10 ? '...' : ''}`);
  hasErrors = true;
}

if (missingInAr.length === 0 && missingInEn.length === 0) {
  console.log("   ✅ Parity test passed. Both languages are perfectly mirrored.");
}

// 3. Scan codebase for t(...) usages
console.log("\n2. Scanning Codebase Usages...");
let tUsages = new Set();
const walkSync = (dir, filelist = []) => {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const dirFile = path.join(dir, file);
    if (fs.statSync(dirFile).isDirectory()) {
       walkSync(dirFile, filelist);
    } else {
       filelist.push(dirFile);
    }
  }
  return filelist;
};

const files = walkSync(srcPath).filter(f => f.endsWith('.ts') || f.endsWith('.tsx'));
const tRegex = /\bt\s*\(\s*['"]([^'"]+)['"]/g;

files.forEach(f => {
  const content = fs.readFileSync(f, 'utf8');
  let match;
  while ((match = tRegex.exec(content)) !== null) {
    if (!match[1].includes('${')) tUsages.add(match[1]); // ignore template patterns
  }
});

console.log(`   Total strict t('x') calls: ${tUsages.size}`);

// 4. Undefined keys check
const missingInDef = Array.from(tUsages).filter(k => !enKeys.has(k));
if (missingInDef.length > 0) {
  console.error(`❌ Found ${missingInDef.length} keys used in code but completely undefined in dictionaries:`);
  console.error(`   ${missingInDef.slice(0, 10).join(', ')}${missingInDef.length > 10 ? '...' : ''}`);
  hasErrors = true;
} else {
  console.log("   ✅ No undefined keys used in the codebase.");
}

// 5. Unused keys check
const unusedKeys = Array.from(enKeys).filter(k => {
  return !tUsages.has(k) && !k.startsWith('subjects.') && !k.includes('error');
});

if (unusedKeys.length > 0) {
  console.warn(`\n⚠️  Found ${unusedKeys.length} keys defined in dictionaries but never explicitly called in code via strict t('x').`);
  console.warn(`   (Note: These might be referenced dynamically like t(category) or fallbacks)`);
  hasWarnings = true;
} else {
  console.log("   ✅ All defined keys seem properly utilized.");
}

console.log("\n=========================================");
if (hasErrors) {
  console.error("❌ I18n Audit FAILED. Please fix the missing parity or undefined keys.");
  process.exit(1);
} else {
  console.log("🎉 I18n Audit PASSED successfully.");
  process.exit(0);
}
