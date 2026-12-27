package boundless.security;



/**
 * <p>
 * Title:
 * </p>
 * <p>
 * Description:
 * </p>
 * <p>
 * Copyright: Copyright (c) 2003
 * </p>
 * <p>
 * Company: www.fjqiji.com
 * </p>
 * 
 * @author laisz
 * @version 1.0
 */
public class DesEncrypterUtil {
	public static String encrypt(String str){
		if(null==str) return null;
		DesEncrypter de = new DesEncrypter();
		return de.encrypt(str);
	}
	public static String decrypt(String str){
		try{
		if(null==str) return null;
		DesEncrypter de = new DesEncrypter();
		return de.decrypt(str);
		}catch (Exception e) {
			DesEncrypter de = new DesEncrypter();
			return de.decrypt(str);
		}
	}
}
