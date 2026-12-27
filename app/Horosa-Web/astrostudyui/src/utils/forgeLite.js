// node-forge 按需引:只要 AES、SHA-256 与编码工具三件。整包还带证书 / TLS / PKCS / 私钥生成等,首屏脚本里全用不上。
// 各文件把自己挂到同一个 forge 对象上,用法与整包相同(forge.cipher / forge.md.sha256 / forge.util)。
import forge from 'node-forge/lib/forge';
import 'node-forge/lib/util';
import 'node-forge/lib/aes';
import 'node-forge/lib/sha256';

export default forge;
