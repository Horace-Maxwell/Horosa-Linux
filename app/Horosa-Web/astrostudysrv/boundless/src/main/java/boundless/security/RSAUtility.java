package boundless.security;

import java.math.BigInteger;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.interfaces.RSAPrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.RSAPrivateKeySpec;
import java.security.spec.RSAPublicKeySpec;

import javax.crypto.Cipher;

import boundless.spring.help.interceptor.RsaParam;
import boundless.utility.JsonUtility;


public class RSAUtility extends SecurityUtility {

	/**
	 * RSA加密
	 * @param plain 明文字节数组
	 * @param modulus 模数，16进制的字符串
	 * @param publicExponent 公钥指数，16进制的字符串， 一般为"10001"代表16进制0x10001
	 * @return 密文字节数组
	 * @throws Exception
	 */
	public static byte[] encrypt(byte[] plain, String modulus, String publicExponent) throws Exception{
		Cipher cipher = Cipher.getInstance("RSA/ECB/PKCS1Padding", bcProvider);
		PublicKey key = getPublicKey(modulus, publicExponent);
		cipher.init(Cipher.ENCRYPT_MODE, key);
		byte[] dest = cipher.doFinal(plain);
		
		return dest;
		
	}
	
	/**
	 * RSA解密
	 * @param cipherData 密文字节数组
	 * @param modulus 模数，16进制的字符串
	 * @param privateExponent 私钥指数，16进制的字符串
	 * @return 明文字节数组
	 * @throws Exception
	 */
	public static byte[] decrypt(byte[] cipherData, String modulus, String privateExponent) throws Exception {
		Cipher cipher = Cipher.getInstance("RSA/ECB/PKCS1Padding", bcProvider);
		PrivateKey key = getRSAPrivateKey(modulus, privateExponent);
		cipher.init(Cipher.DECRYPT_MODE, key);
		byte[] dest = cipher.doFinal(cipherData);
		
		return dest;
	}
	
	public static byte[] decrypt(String base64, String modulus, String privateExponent) {
		try{
			byte[] cypherdata = SecurityUtility.fromBase64(base64);
			return decrypt(cypherdata, modulus, privateExponent);
		}catch(Exception e){
			throw new RuntimeException(e);
		}
	}
	
	public static PublicKey getPublicKey(String modulus, String publicExponent) throws Exception{
		BigInteger  m = new BigInteger(modulus, 16);
		BigInteger  e = new BigInteger(publicExponent, 16);
		RSAPublicKeySpec keySpec = new RSAPublicKeySpec(m, e);
	    KeyFactory fact = KeyFactory.getInstance("RSA", bcProvider);
	    
	    PublicKey pubKey = fact.generatePublic(keySpec);
	    return pubKey;		
	}

	public static PrivateKey getRSAPrivateKey(String modulus, String privateExponent) throws Exception {
		BigInteger  m = new BigInteger(modulus, 16);
		BigInteger  e = new BigInteger(privateExponent, 16);
		RSAPrivateKeySpec spec = new RSAPrivateKeySpec(m, e);
		KeyFactory fact = KeyFactory.getInstance("RSA", bcProvider);
		
		return fact.generatePrivate(spec);
	}
	
	public static RsaParam genRsaParam() {
		try {			
			KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
			gen.initialize(2048);
			KeyPair key = gen.generateKeyPair();
			RSAPrivateKey privkey = (RSAPrivateKey)key.getPrivate();
			RSAPublicKey pubkey = (RSAPublicKey)key.getPublic();
			RsaParam param = new RsaParam();
			param.reqencrypt = true;
			param.rspencrypt = true;
			param.modulus = privkey.getModulus().toString(16).toUpperCase();
			param.privexp = privkey.getPrivateExponent().toString(16).toUpperCase();
			param.pubexp = pubkey.getPublicExponent().toString(16).toUpperCase();
			
			return param;
		}catch(Exception e) {
			throw new RuntimeException(e);
		}
	}
	
	public static String getModulus(KeyPair key) {
		RSAPrivateKey privkey = (RSAPrivateKey)key.getPrivate();
		return privkey.getModulus().toString(16);
	}
	
	public static String getPrivExp(KeyPair key) {
		RSAPrivateKey privkey = (RSAPrivateKey)key.getPrivate();
		return privkey.getPrivateExponent().toString(16);
	}
	
	public static String getPubExp(KeyPair key) {
		RSAPublicKey pubkey = (RSAPublicKey)key.getPublic();
		return pubkey.getPublicExponent().toString(16);
	}
	
}
