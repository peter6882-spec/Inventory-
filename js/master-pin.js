// 保底密碼驗證（供後台等頁面共用）
//
// 設計說明：
// - 這裡只存密碼的「指紋」(PBKDF2-SHA256 + 隨機 salt + 200000 次迭代)，不是明碼。
// - 明碼不存在於任何檔案、設定、資料庫或 commit 紀錄中；驗證在瀏覽器用 Web Crypto 進行。
// - 要更換保底密碼：在本機用 Node 重新產生 salt 與雜湊，替換下方三個常數即可，明碼不要寫進檔案。
//     node -e "const c=require('crypto');const pw=process.argv[1];const s=c.randomBytes(16);
//       const h=c.pbkdf2Sync(Buffer.from(pw,'utf8'),s,200000,32,'sha256');
//       console.log('salt',s.toString('hex'));console.log('hash',h.toString('hex'));" '你的新密碼'
//
// 安全限制（務必知悉）：程式碼公開 → salt 與雜湊亦為公開。短的純數字密碼即使有 PBKDF2，
// 仍可能被離線暴力破解。若需更強保護，請改用較長的英數混合密碼並重新產生雜湊。

const MASTER_PIN_SALT = 'ea92fc032082922262556049a3b6a3ff';
const MASTER_PIN_HASH = '7f14fd067ab539f33d884e56fec83716060be05c5d8f9a5754d7fc84299a23fb';
const MASTER_PIN_ITER = 200000;

function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return bytes;
}

function bytesToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

// 回傳 Promise<boolean>：輸入是否等於保底密碼。任何異常一律視為 false（不可因錯誤而放行）。
export async function verifyMasterPin(input) {
    try {
        if (!input || !window.crypto || !window.crypto.subtle) return false;
        const enc = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey(
            'raw', enc.encode(input), { name: 'PBKDF2' }, false, ['deriveBits']
        );
        const bits = await crypto.subtle.deriveBits(
            { name: 'PBKDF2', salt: hexToBytes(MASTER_PIN_SALT), iterations: MASTER_PIN_ITER, hash: 'SHA-256' },
            keyMaterial,
            256
        );
        const got = bytesToHex(bits);
        // 長度相同再逐字元比對
        if (got.length !== MASTER_PIN_HASH.length) return false;
        let diff = 0;
        for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ MASTER_PIN_HASH.charCodeAt(i);
        return diff === 0;
    } catch (e) {
        return false;
    }
}
